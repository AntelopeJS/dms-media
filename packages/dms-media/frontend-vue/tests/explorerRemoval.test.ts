import { expect, it, vi } from "vitest";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import { inBrowserApp } from "./fixtures/serverRender";
import { createLibraryActions } from "../app/build/library/libraryActions";
import { createMediaLibrary } from "../app/build/library/libraryCore";
import { createExplorerAccess } from "../app/composables/library/explorerAccess";
import { createRemovalCommands } from "../app/composables/library/explorerRemovalCommands";

it("says why a folder cannot be deleted when what it holds cannot be read", async () => {
  const presentError = vi.fn();
  vi.stubGlobal("useApiErrorPresenter", () => ({ presentError }));
  const folder = mediaFolder({ id: "gone" });
  const refusal = new Error("404");
  const { result: commands } = inBrowserApp(
    () => {
      const core = createMediaLibrary({ mode: "browse" });
      const library = { ...core, actions: createLibraryActions(core) };
      return createRemovalCommands(library, createExplorerAccess(library), () =>
        Promise.resolve(),
      );
    },
    ({ url }) => {
      if (url.endsWith("/impact")) throw refusal;
      return mediaTree([folder]);
    },
  );
  await commands.deleteFolder(folder);
  expect(presentError).toHaveBeenCalledWith(refusal, {
    fallbackKey: "dms_media.toasts.delete_failed",
  });
});
