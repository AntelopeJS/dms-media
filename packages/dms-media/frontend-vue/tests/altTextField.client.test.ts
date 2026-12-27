import { h, shallowRef } from "vue";
import { expect, it } from "vitest";
import { clientMount, fire, only, settle, type } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";
import AltTextField from "../app/components/shared/AltTextField.vue";

async function mountField(save: (alt: string) => Promise<boolean>) {
  const asset = shallowRef(mediaFile({ id: "a" }));
  const { root } = await clientMount(() =>
    h(AltTextField, { asset: asset.value, canEdit: true, save }),
  );
  const field = () => only(root, "DmsInputTextarea");
  return { asset, field, text: () => field().attributes.get("modelValue") };
}

it("shows the next file's own alt text, and saves nothing to it, when it is chosen before the save ends", async () => {
  const saved: string[] = [];
  let endSave: (isSaved: boolean) => void = () => undefined;
  const { asset, field, text } = await mountField((alt) => {
    saved.push(`${asset.value.id}: ${alt}`);
    return new Promise((done) => (endSave = done));
  });
  await type(field(), "Red car");
  await fire(field(), "onBlur");
  asset.value = mediaFile({ id: "b", alt: "Blue boat" });
  await settle();
  expect(text()).toBe("Blue boat");
  endSave(true);
  await settle();
  await fire(field(), "onBlur");
  expect(text()).toBe("Blue boat");
  expect(saved).toEqual(["a: Red car"]);
});

it("keeps the alt text being typed when the library reads the same file again", async () => {
  const { asset, field, text } = await mountField(() => Promise.resolve(true));
  await type(field(), "A harbour at du");
  asset.value = mediaFile({ id: "a", starred: true });
  await settle();
  expect(text()).toBe("A harbour at du");
  asset.value = mediaFile({ id: "a", alt: "Written by a colleague" });
  await settle();
  expect(text()).toBe("Written by a colleague");
});
