import { h } from "vue";
import { expect, it, vi } from "vitest";
import type { MediaAsset, MediaTree } from "../app/types/media";
import {
  allOf,
  clientMount,
  fire,
  only,
  settle,
  type,
} from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import type { Backend } from "./fixtures/serverRender";
import FileProperties from "../app/components/FileProperties.vue";

const FILE_URL = "/modules/media/file?asset=";
const RIGHTS = { read: true, write: true, manage: true };
const FOLDER = { id: "folder", name: "Folder", visibility: "private" };

interface PropertiesBackend {
  write?: () => Promise<object>;
  /** Answers the folder tree, which the page reads for a move alone. */
  readTree?: () => MediaTree;
  isOwner?: boolean;
}

/** The properties of the first of `files`, shown to someone who manages their folder. */
async function mountProperties(
  files: MediaAsset[],
  {
    write = () => Promise.resolve({ ok: true }),
    readTree = () => mediaTree([]),
    isOwner = true,
  }: PropertiesBackend = {},
) {
  const writes: (object | undefined)[] = [];
  const respond: Backend = ({ url, method, body }) => {
    if (method === "POST") {
      writes.push(body);
      return write();
    }
    const asset = files.find((file) => url.includes(`/assets/${file.id}/`));
    if (asset)
      return {
        asset,
        folder: { ...FOLDER, rights: RIGHTS },
        isOwner,
        path: [],
      };
    return url.endsWith("/tree")
      ? readTree()
      : { assets: files, total: files.length };
  };
  const { root, goTo } = await clientMount(() => h(FileProperties), {
    url: `${FILE_URL}${files[0]?.id}`,
    respond,
  });
  const name = () => only(root, "UInput");
  const alt = () => only(root, "DmsInputTextarea");
  return { root, name, alt, writes, show: (id: string) => goTo(FILE_URL + id) };
}

it("leaves the next file as it is when the alt text of the one before is saved late", async () => {
  let endSave: () => void = () => undefined;
  const { alt, show } = await mountProperties(
    [mediaFile({ id: "a" }), mediaFile({ id: "b", alt: "Blue boat" })],
    {
      write: () => new Promise((done) => (endSave = () => done({ ok: true }))),
    },
  );
  await type(alt(), "Red car");
  await fire(alt(), "onBlur");
  await show("b");
  expect(alt().attributes.get("modelValue")).toBe("Blue boat");
  endSave();
  await settle();
  expect(alt().attributes.get("modelValue")).toBe("Blue boat");
});

it("leaves the next file's name as it is when the rename of the one before is refused late", async () => {
  let refuse: (error: Error) => void = () => undefined;
  const { name, show } = await mountProperties(
    [mediaFile({ id: "a" }), mediaFile({ id: "b" })],
    { write: () => new Promise((_, fail) => (refuse = fail)) },
  );
  await type(name(), "car");
  await fire(name(), "onBlur");
  await show("b");
  refuse(new Error("Refused"));
  await settle();
  expect(name().attributes.get("modelValue")).toBe("b");
});

it("keeps the name being typed when the alt text is saved", async () => {
  const { name, alt } = await mountProperties([mediaFile({ id: "a" })]);
  await type(alt(), "Red car");
  await type(name(), "harbour at n");
  await fire(alt(), "onBlur");
  expect(name().attributes.get("modelValue")).toBe("harbour at n");
});

it("keeps the case of the extension: leaving the field renames nothing, a new name keeps it", async () => {
  const { name, writes } = await mountProperties([
    mediaFile({ id: "a", name: "DSC_0001.JPG" }),
  ]);
  await fire(name(), "onBlur");
  expect(writes).toEqual([]);
  await type(name(), "harbour");
  await fire(name(), "onBlur");
  expect(writes).toEqual([{ name: "harbour.JPG" }]);
});

it.each([
  { reader: "the owner", isOwner: true },
  { reader: "a manager who is not the owner", isOwner: false },
])(
  "lets the owner alone change the visibility: $reader",
  async ({ isOwner }) => {
    const { root } = await mountProperties([mediaFile()], { isOwner });
    const isLocked = allOf(root, "DmsRadioRow").map((choice) =>
      choice.attributes.get("disabled"),
    );
    expect(isLocked).toEqual([!isOwner, !isOwner, !isOwner]);
  },
);

it("offers the folders as they are when Move is pressed, or says why they cannot be read", async () => {
  const open = vi.fn((_: { folders?: object[] }) => Promise.resolve(null));
  const presentError = vi.fn();
  vi.stubGlobal("useOverlay", () => ({ create: () => ({ open }) }));
  vi.stubGlobal("useApiErrorPresenter", () => ({ presentError }));
  const failure = new Error("502");
  let isServerUp = false;
  const folders = [mediaFolder({ id: "elsewhere" })];
  const { root } = await mountProperties([mediaFile()], {
    readTree: () => {
      if (!isServerUp) throw failure;
      return mediaTree(folders);
    },
  });
  const move = () => only(root, "UButton", "dms_media.file.move");
  await fire(move(), "onClick");
  expect(open).not.toHaveBeenCalled();
  expect(presentError).toHaveBeenCalledWith(failure, {
    fallbackKey: "dms_media.toasts.move_failed",
  });
  isServerUp = true;
  await fire(move(), "onClick");
  expect(open.mock.lastCall?.[0].folders).toEqual(folders);
});
