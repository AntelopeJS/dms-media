import { h } from "vue";
import { expect, it } from "vitest";
import { allOf, clientMount, fire, only } from "./fixtures/clientMount";
import { mediaFolder } from "./fixtures/mediaFolder";
import MoveDialog from "../app/components/dialogs/MoveDialog.vue";

it("offers a new folder only where the member may create one", async () => {
  const uploadOnly = { read: true, write: true, manage: false };
  const { root } = await clientMount(() =>
    h(MoveDialog, {
      title: "Move",
      folders: [
        mediaFolder({ id: "managed" }),
        mediaFolder({ id: "upload-only", rights: uploadOnly }),
        mediaFolder({ id: "linked", acceptsSubfolders: false }),
      ],
      recentIds: ["managed", "upload-only", "linked"],
      right: "write",
      createFolder: () => Promise.resolve({ isDone: true }),
    }),
  );
  const isOffered = () =>
    allOf(root, "UButton").some(
      ({ attributes }) =>
        attributes.get("label") === "dms_media.actions.new_folder",
    );
  const offeredIn = new Map([["the root", isOffered()]]);
  for (const id of ["managed", "upload-only", "linked"]) {
    await fire(only(root, "UButton", id), "onClick");
    offeredIn.set(id, isOffered());
  }
  expect(Object.fromEntries(offeredIn)).toEqual({
    "the root": false,
    managed: true,
    "upload-only": false,
    linked: false,
  });
});
