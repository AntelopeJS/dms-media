import { h } from "vue";
import { expect, it } from "vitest";
import { allOf, clientMount } from "./fixtures/clientMount";
import FieldUploadList from "../app/components/field/FieldUploadList.vue";
import type {
  UploadItem,
  UploadStatus,
} from "../app/composables/useUploadQueue";

const upload = (status: UploadStatus): UploadItem => ({
  id: status,
  name: `${status}.txt`,
  size: 1,
  mimetype: "text/plain",
  folderId: "folder",
  folderName: "Folder",
  batchId: "batch",
  status,
  loaded: 0,
});

it("offers to cancel an upload until the server checks it", async () => {
  const { root } = await clientMount(() =>
    h(FieldUploadList, {
      items: [upload("uploading"), upload("checking")],
      failureText: () => "",
      isFailed: () => false,
    }),
  );
  expect(
    allOf(root, "UButton").map((button) => button.attributes.get("aria-label")),
  ).toEqual(["dms_media.field_widget.upload.cancel uploading.txt"]);
});
