import { expect, it, vi } from "vitest";
import { mediaFile } from "./fixtures/mediaFile";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import { inBrowserApp } from "./fixtures/serverRender";
import { answerUpload, droppedFiles, stubStorage } from "./fixtures/uploads";
import { createMediaLibrary } from "../app/build/library/libraryCore";
import { createLibraryActions } from "../app/build/library/libraryActions";
import { useExplorerUploads } from "../app/composables/library/useExplorerUploads";

const FOLDERS = [mediaFolder({ id: "a" }), mediaFolder({ id: "b" })];

it("keeps every file a picker uploaded ticked when its folder is left meanwhile", async () => {
  const puts = stubStorage();
  const { result } = inBrowserApp(
    () => {
      const core = createMediaLibrary({ mode: "pick" });
      const library = { ...core, actions: createLibraryActions(core) };
      const pick = ({ id }: { id: string }) =>
        library.selection.select(id, { extend: false, toggle: true });
      return { library, uploads: useExplorerUploads(library, { pick }) };
    },
    (read) => {
      if (read.url.endsWith("/tree")) return mediaTree(FOLDERS);
      if (read.url.includes("/upload/")) return answerUpload(read);
      const assets = read.url.includes("/folders/a/")
        ? ["one.txt", "two.txt"].map((id) => mediaFile({ id, folderId: "a" }))
        : [];
      return { assets, total: assets.length, facets: {} };
    },
  );
  const { library, uploads } = result;
  const ticked = () => [...library.selection.selectedIds.value].sort();
  await library.tree.ready();
  await library.openFolder("a");
  uploads.enqueue(droppedFiles("one.txt", "two.txt"), { id: "a", name: "a" });
  await vi.waitFor(() => expect(puts).toHaveLength(2));
  puts[0]?.onload();
  await vi.waitFor(() => expect(ticked()).toEqual(["one.txt"]));
  await library.openFolder("b");
  puts[1]?.onload();
  await vi.waitFor(() => expect(ticked()).toEqual(["one.txt", "two.txt"]));
});
