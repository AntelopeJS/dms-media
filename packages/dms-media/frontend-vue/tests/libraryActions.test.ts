import { expect, it, vi } from "vitest";
import { z } from "zod";
import { mediaFile } from "./fixtures/mediaFile";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import { type Backend, inBrowserApp } from "./fixtures/serverRender";
import { createLibraryActions } from "../app/build/library/libraryActions";
import { createMediaLibrary } from "../app/build/library/libraryCore";

interface ShownToast {
  title: string;
  actions?: { onClick: () => Promise<void> }[];
}

const TREE = mediaTree([mediaFolder({ id: "a" }), mediaFolder({ id: "b" })]);
const EMPTY_PAGE = { assets: [], total: 0, facets: {} };

/** The library of two folders and its actions, `respond` answering all but the tree. */
async function openLibrary(respond: Backend) {
  const toasts: ShownToast[] = [];
  vi.stubGlobal("useToast", () => ({
    add: (toast: ShownToast) => toasts.push(toast),
  }));
  const { result } = inBrowserApp(
    () => {
      const library = createMediaLibrary({ mode: "browse" });
      return { library, actions: createLibraryActions(library) };
    },
    (read) => (read.url.endsWith("/tree") ? TREE : respond(read)),
  );
  await result.library.tree.ready();
  return { ...result, toasts };
}

it("says which files an undone move left where they are", async () => {
  const refused = [{ id: "photo", status: 403, message: "No access" }];
  const { actions, toasts } = await openLibrary(({ body }) =>
    body && "folderId" in body && body.folderId === "b"
      ? { done: ["photo"], refused: [] }
      : { done: [], refused },
  );
  await actions.moveAssets([mediaFile({ id: "photo", folderId: "a" })], "b");
  await toasts[0]?.actions?.[0]?.onClick();
  expect(toasts.map((toast) => toast.title)).toEqual([
    "dms_media.toasts.moved_to 1 b",
    "dms_media.toasts.partial 0 1",
  ]);
});

it("says a file deleted since the move is gone when the move is undone", async () => {
  const refused = [{ id: "photo", status: 404, message: "File not found" }];
  const { actions, toasts } = await openLibrary(({ body }) => {
    if (!body || !("folderId" in body)) return EMPTY_PAGE;
    return body.folderId === "b"
      ? { done: ["photo"], refused: [] }
      : { done: [], refused };
  });
  await actions.moveAssets([mediaFile({ id: "photo", folderId: "a" })], "b");
  await toasts[0]?.actions?.[0]?.onClick();
  expect(toasts.map((toast) => toast.title)).toEqual([
    "dms_media.toasts.moved_to 1 b",
    "dms_media.toasts.already_deleted 1",
  ]);
});

it("stars and unstars a folder a search found", async () => {
  const sent: (object | undefined)[] = [];
  const { library, actions } = await openLibrary(({ method, body }) => {
    if (method === "POST") sent.push(body);
    return { ...EMPTY_PAGE, folders: [mediaFolder({ id: "a" })] };
  });
  await library.search("a");
  for (const shown of [true, false]) {
    const [found] = library.visibleFolders.value;
    if (found) await actions.toggleStar(found, "folder");
    expect(library.visibleFolders.value[0]?.starred).toBe(shown);
  }
  expect(sent).toEqual([
    { kind: "folder", targetId: "a", starred: true },
    { kind: "folder", targetId: "a", starred: false },
  ]);
});

it("stars the folder again in the tree when its removal from Starred is undone", async () => {
  const { library, actions, toasts } = await openLibrary(() => ({
    ...EMPTY_PAGE,
    folders: [mediaFolder({ id: "a", starred: true })],
  }));
  library.tree.patchFolder("a", { starred: true });
  await library.open({ kind: "view", view: "starred" });
  const [folder] = library.visibleFolders.value;
  if (folder) await actions.toggleStar(folder, "folder");
  expect(library.tree.foldersById.value.get("a")?.starred).toBe(false);
  await toasts[0]?.actions?.[0]?.onClick();
  expect(library.tree.foldersById.value.get("a")?.starred).toBe(true);
});

const moveRequestBody = z.object({
  ids: z.array(z.string()),
  folderId: z.string(),
});

it("undoes a multi-folder move by returning each moved file to its original folder", async () => {
  const moves: { ids: string[]; folderId: string }[] = [];
  const { actions, toasts } = await openLibrary(({ url, body }) => {
    const parsed = url.endsWith("/assets/bulk/move")
      ? moveRequestBody.safeParse(body)
      : undefined;
    if (parsed?.success) {
      moves.push(parsed.data);
      if (parsed.data.folderId === "b") {
        return {
          done: ["from-a", "from-c"],
          refused: [{ id: "stuck", status: 403, message: "Denied" }],
        };
      }
      return { done: parsed.data.ids, refused: [] };
    }
    return EMPTY_PAGE;
  });
  await actions.moveAssets(
    [
      mediaFile({ id: "from-a", folderId: "a" }),
      mediaFile({ id: "from-c", folderId: "c" }),
      mediaFile({ id: "stuck", folderId: "a" }),
    ],
    "b",
  );
  await toasts[0]?.actions?.[0]?.onClick();
  expect(moves.slice(1)).toEqual([
    { ids: ["from-a"], folderId: "a" },
    { ids: ["from-c"], folderId: "c" },
  ]);
});
