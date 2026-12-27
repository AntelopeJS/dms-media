import { h } from "vue";
import { assert, expect, it, vi } from "vitest";
import { clientMount, fire, only, type } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import { inBrowserApp } from "./fixtures/serverRender";
import { createLibraryActions } from "../app/build/library/libraryActions";
import { createMediaLibrary } from "../app/build/library/libraryCore";
import NameDialog from "../app/components/dialogs/NameDialog.vue";
import { createNamingCommands } from "../app/composables/library/explorerNamingCommands";

type DialogProps = InstanceType<typeof NameDialog>["$props"];

it("stays open with the typed name when the server cannot rename the file", async () => {
  const open = vi.fn((_: DialogProps) => Promise.resolve(null));
  vi.stubGlobal("useOverlay", () => ({ create: () => ({ open }) }));
  let isServerUp = false;
  const respond = () => {
    if (!isServerUp) throw new Error("502");
    return { ok: true };
  };
  const { result: commands } = inBrowserApp(() => {
    const core = createMediaLibrary({ mode: "browse" });
    const library = { ...core, actions: createLibraryActions(core) };
    return createNamingCommands(library, () => Promise.resolve());
  }, respond);
  await commands.renameAsset(mediaFile({ name: "boat.png" }));
  const dialog = open.mock.lastCall?.[0];
  assert(dialog);
  const onClose = vi.fn();
  const { root } = await clientMount(
    () => h(NameDialog, { ...dialog, onClose }),
    { respond },
  );
  await type(only(root, "UInput"), "harbour");
  await fire(only(root, "form"), "onSubmit");
  expect(onClose).not.toHaveBeenCalled();
  expect(only(root, "UInput").attributes.get("modelValue")).toBe("harbour");
  isServerUp = true;
  await fire(only(root, "form"), "onSubmit");
  expect(onClose).toHaveBeenCalledWith("harbour.png");
});
