import { expect, it } from "vitest";
import { useFileDetails } from "../app/composables/useFileDetails";
import { settle } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import { inBrowserApp } from "./fixtures/serverRender";

const FOLDER_URL = "/api/media/folders/folder/assets";
const RIGHTS = { read: true, write: true, manage: true };

/** Opens the file at `position` of a folder of `count` files, and gives the pages of neighbours it read. */
async function openFile(position: number, count: number) {
  const files = Array.from({ length: count }, (_, index) =>
    mediaFile({ id: `f${index}` }),
  );
  const { result, reads } = inBrowserApp(
    () => useFileDetails(ref(`f${position}`)),
    ({ url, query }) => {
      const asset = files.find((file) => url.includes(`/assets/${file.id}/`));
      if (asset) return { asset, folder: { rights: RIGHTS }, path: [] };
      if (url !== FOLDER_URL) return {};
      const offset = Number(query.offset);
      return {
        assets: files.slice(offset, offset + Number(query.limit)),
        total: count,
      };
    },
  );
  await settle();
  const neighbourReads = reads()
    .filter((read) => read.includes(FOLDER_URL))
    .map((read) => read.match(/offset=\d+&limit=\d+/)?.[0]);
  return { file: result, neighbourReads };
}

it.each([300, 500])(
  "reads the neighbours once in a folder of %i files, which one page holds",
  async (count) => {
    const { file, neighbourReads } = await openFile(260, count);
    expect(neighbourReads).toEqual(["offset=0&limit=500"]);
    expect(file.previous.value?.id).toBe("f259");
    expect(file.next.value?.id).toBe("f261");
    expect(file.index.value).toBe(260);
    expect(file.total.value).toBe(count);
  },
);

it("reads the neighbours again around the file in a folder larger than a page", async () => {
  const { file, neighbourReads } = await openFile(480, 600);
  expect(neighbourReads).toEqual([
    "offset=0&limit=500",
    "offset=230&limit=500",
  ]);
  expect(file.siblings.value.at(-1)?.id).toBe("f599");
  expect(file.previous.value?.id).toBe("f479");
  expect(file.next.value?.id).toBe("f481");
  expect(file.index.value).toBe(480);
});
