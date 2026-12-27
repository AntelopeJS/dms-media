import { h, shallowRef } from "vue";
import { expect, it, vi } from "vitest";
import { allOf, clientMount, fire, only } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import AssetThumb from "../app/components/shared/AssetThumb.vue";

it("shows the new thumbnail of an edited file whose old one no longer loads", async () => {
  let version = 1;
  const asset = shallowRef(mediaFile({ id: "cropped" }));
  const { root } = await clientMount(
    () => h(AssetThumb, { asset: asset.value }),
    {
      respond: () => ({
        previews: { cropped: `https://media.test/v${version}` },
      }),
    },
  );
  await vi.waitFor(() => only(root, "img"));
  await fire(only(root, "img"), "onError");
  expect(allOf(root, "img")).toEqual([]);
  version = 2;
  asset.value = { ...asset.value, updatedAt: "2026-10-02T10:00:00.000Z" };
  await vi.waitFor(() =>
    expect(only(root, "img").attributes.get("src")).toBe(
      "https://media.test/v2",
    ),
  );
});
