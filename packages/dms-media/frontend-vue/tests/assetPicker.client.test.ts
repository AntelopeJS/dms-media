import { h, ref } from "vue";
import { expect, it, vi } from "vitest";
import { clientMount, fire, only, settle } from "./fixtures/clientMount";
import { mediaFolder } from "./fixtures/mediaFolder";
import { answerUpload, droppedFiles, stubStorage } from "./fixtures/uploads";
import AssetPicker from "../app/components/AssetPicker.vue";
import { fieldTypesLabel } from "../app/utils/fieldTypes";

vi.stubGlobal("useFormField", () => ({
  color: ref(),
  name: ref("files"),
  id: ref("files"),
  ariaAttrs: ref({}),
  emitFormChange: () => undefined,
}));
vi.stubGlobal("useEnclosingForm", () => undefined);

interface FieldProps {
  max?: number;
  mimetypes?: string[];
}

/** A multiple field bound to a folder it may upload to, and what it holds. */
async function mountField(props: FieldProps) {
  const held = ref<string[]>([]);
  const { root } = await clientMount(
    () =>
      h(AssetPicker, {
        ...props,
        multiple: true,
        bindingId: "binding",
        modelValue: held.value,
        "onUpdate:modelValue": (next) => {
          held.value = [next ?? []].flat();
        },
      }),
    {
      respond: (read) =>
        read.url.includes("/bindings/")
          ? {
              folder: mediaFolder(),
              maxUploadBytes: 1_000_000,
              allowedMimetypes: ["*"],
            }
          : answerUpload(read),
    },
  );
  return { held, chooser: () => only(root, "UFileUpload") };
}

it("refuses the files that find no room once the running uploads end", async () => {
  const puts = stubStorage();
  const { held, chooser } = await mountField({ max: 3 });
  const choose = (...names: string[]) =>
    fire(chooser(), "onUpdate:modelValue", droppedFiles(...names));
  await choose("1.txt", "2.txt");
  await choose("3.txt", "4.txt");
  for (let index = 0; index < 4; index += 1) {
    puts[index]?.onload();
    await settle();
  }
  expect(held.value).toEqual(["1.txt", "2.txt", "3.txt"]);
  expect(puts).toHaveLength(3);
});

it("offers Office files in the browser's chooser when the field takes them", async () => {
  const { chooser } = await mountField({
    mimetypes: ["application/vnd.openxmlformats-officedocument.*", "image/*"],
  });
  expect(chooser().attributes.get("accept")).toBe(".docx,.xlsx,.pptx,image/*");
});

it("names the Office files a field takes", () => {
  expect(
    fieldTypesLabel(
      ["application/vnd.openxmlformats-officedocument.*"],
      (key) => key,
    ),
  ).toBe("dms_media.types.document");
});
