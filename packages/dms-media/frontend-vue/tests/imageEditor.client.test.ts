import { defineComponent, h } from "vue";
import { assert, it } from "vitest";
import { allOf, clientMount, fire, only, settle } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import { mediaFolder } from "./fixtures/mediaFolder";
import ImageEditor from "../app/components/ImageEditor.vue";
import type { AssetDetails, DeliveryPreset } from "../app/types/media";

interface EditorBackend {
  details?: Partial<AssetDetails>;
  presets?: Partial<DeliveryPreset>[];
}

/** The editor on a small image, beside another reader of the file's details. */
async function mountEditor({ details, presets = [] }: EditorBackend = {}) {
  let refreshDetails: () => Promise<void> = () => Promise.resolve();
  const page = defineComponent({
    setup() {
      const read = useApiData(MEDIA_READS.details("a"));
      refreshDetails = () => read.refresh();
      return () => h(ImageEditor);
    },
  });
  const { root } = await clientMount(() => h(page), {
    url: "/modules/media/editor?asset=a",
    respond: ({ url }) => {
      if (url.endsWith("/presets")) return { presets };
      if (url.endsWith("/read-url")) return { url: "https://storage.test/a" };
      return {
        asset: mediaFile({ id: "a", width: 100, height: 100 }),
        folder: mediaFolder(),
        path: [],
        ...details,
      };
    },
  });
  return { root, refreshDetails: () => refreshDetails() };
}

it("keeps a rotation when the file's details are read again", async () => {
  const { root, refreshDetails } = await mountEditor();
  const [rotate] = allOf(root, "UButton").filter(
    (button) =>
      button.attributes.get("aria-label") === "dms_media.editor.rotate_right",
  );
  assert(rotate);
  await fire(rotate, "onClick");
  only(root, "UButton", "dms_media.editor.save 1");
  await refreshDetails();
  await settle();
  only(root, "UButton", "dms_media.editor.save 1");
});
