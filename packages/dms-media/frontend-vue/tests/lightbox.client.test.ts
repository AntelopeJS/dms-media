import { h, ref } from "vue";
import { expect, it } from "vitest";
import { allOf, clientMount, only, settle } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import MediaLightbox from "../app/components/shared/MediaLightbox.vue";

it("loads the image again when it is opened after a failed load", async () => {
  let isStorageUp = false;
  const open = ref(true);
  const assets = [mediaFile({ id: "a" })];
  const { root } = await clientMount(
    () => h(MediaLightbox, { assets, startId: "a", open: open.value }),
    {
      respond: ({ url }) => {
        if (!url.endsWith("/read-url")) return { previews: {} };
        if (!isStorageUp) throw new Error("502");
        return { url: "https://storage.test/a" };
      },
    },
  );
  expect(allOf(root, "img")).toEqual([]);
  isStorageUp = true;
  open.value = false;
  await settle();
  open.value = true;
  await settle();
  expect(only(root, "img").attributes.get("src")).toBe(
    "https://storage.test/a",
  );
});
