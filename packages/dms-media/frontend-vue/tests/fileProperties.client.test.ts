import { h } from "vue";
import { expect, it } from "vitest";
import type { MediaAsset } from "../app/types/media";
import { clientMount, fire, only, settle, type } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import type { Backend } from "./fixtures/serverRender";
import FileProperties from "../app/components/FileProperties.vue";

const FILE_URL = "/modules/media/file?asset=";
const RIGHTS = { read: true, write: true, manage: true };
const FOLDER = { id: "folder", name: "Folder", visibility: "private" };

/** The properties of the first of `files`, each write answered by `write`. */
async function mountProperties(
  files: MediaAsset[],
  write: () => Promise<object> = () => Promise.resolve({ ok: true }),
) {
  const writes: (object | undefined)[] = [];
  const respond: Backend = ({ url, method, body }) => {
    if (method === "POST") {
      writes.push(body);
      return write();
    }
    const asset = files.find((file) => url.includes(`/assets/${file.id}/`));
    if (asset)
      return { asset, folder: { ...FOLDER, rights: RIGHTS }, path: [] };
    return url.endsWith("/tree")
      ? { folders: [], root: {}, views: {} }
      : { assets: files, total: files.length };
  };
  const { root, goTo } = await clientMount(() => h(FileProperties), {
    url: `${FILE_URL}${files[0]?.id}`,
    respond,
  });
  const name = () => only(root, "UInput");
  const alt = () => only(root, "DmsInputTextarea");
  return { name, alt, writes, show: (id: string) => goTo(FILE_URL + id) };
}

it("leaves the next file as it is when the alt text of the one before is saved late", async () => {
  let endSave: () => void = () => undefined;
  const { alt, show } = await mountProperties(
    [mediaFile({ id: "a" }), mediaFile({ id: "b", alt: "Blue boat" })],
    () => new Promise((done) => (endSave = () => done({ ok: true }))),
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
    () => new Promise((_, fail) => (refuse = fail)),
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
