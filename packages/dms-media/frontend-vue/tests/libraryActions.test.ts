import { expect, it, vi } from "vitest";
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
