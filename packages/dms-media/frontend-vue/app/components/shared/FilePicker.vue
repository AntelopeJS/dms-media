<script setup lang="ts">
withDefaults(
  defineProps<{
    /** The file types the picker offers, comma separated, as `<input accept>` takes them. */
    accept?: string;
    /** Lets the user pick several files. */
    multiple?: boolean;
  }>(),
  { accept: undefined, multiple: false },
);
const emit = defineEmits<{
  /** The files the user picked, never empty. */
  select: [files: File[]];
}>();
const upload = useTemplateRef<{ inputRef?: HTMLInputElement }>("upload");

/** Opens the browser's file picker, which offers the same files again after a pick. */
function open(): void {
  const input = upload.value?.inputRef;
  if (!input) return;
  input.value = "";
  input.click();
}

function onPick(picked: File | File[] | null | undefined): void {
  const files = Array.isArray(picked) ? picked : picked ? [picked] : [];
  if (files.length) emit("select", files);
}

defineExpose({ open });
</script>

<template>
  <UFileUpload
    ref="upload"
    :model-value="null"
    :accept="accept"
    :multiple="multiple"
    :dropzone="false"
    :interactive="false"
    class="hidden"
    @update:model-value="onPick"
  >
    <template #default />
  </UFileUpload>
</template>
