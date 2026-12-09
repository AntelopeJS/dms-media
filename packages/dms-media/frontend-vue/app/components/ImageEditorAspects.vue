<script setup lang="ts">
import type { RadioGroupItem } from "@nuxt/ui";
import type { AspectOption } from "../utils/editorAspects";
import { FREE_ASPECT_ID } from "../utils/editorAspects";

const props = defineProps<{
  options: AspectOption[];
  labelOf: (option: AspectOption) => string;
}>();
const aspect = defineModel<string>({ required: true });
const { t } = useI18n();

function iconOf(option: AspectOption): string {
  if (option.id === FREE_ASPECT_ID) return "i-ph-selection";
  return option.ratio === 1 ? "i-ph-square" : "i-ph-rectangle";
}

const items = computed<RadioGroupItem[]>(() =>
  props.options.map((option) => ({
    value: option.id,
    label: props.labelOf(option),
    description: option.hint
      ? t(`dms_media.editor.aspect_hints.${option.hint}`)
      : undefined,
    icon: iconOf(option),
    ui: { icon: (option.ratio ?? 1) < 1 ? "rotate-90" : undefined },
  })),
);
</script>

<template>
  <section class="border-default border-b p-4">
    <DmsEyebrowLabel
      :label="t('dms_media.editor.aspect_ratio')"
      tone="muted"
      class="mb-2"
    />
    <URadioGroup
      v-model="aspect"
      :items="items"
      :aria-label="t('dms_media.editor.aspect_ratio')"
      variant="card"
      orientation="horizontal"
      indicator="start"
      size="xs"
      :ui="{
        fieldset: 'grid grid-cols-3 gap-1.5',
        item: 'border-default text-muted has-data-[state=checked]:text-highlighted has-data-[state=checked]:border-(--ui-primary) has-data-[state=checked]:bg-(--dms-accent-tint) relative flex-col items-center rounded-md px-1 py-2 outline-offset-2 hover:bg-(--dms-bg-muted) has-focus-visible:outline-2 has-focus-visible:outline-(--ui-primary)',
        container: 'absolute inset-0 h-auto',
        base: 'size-full rounded-md opacity-0',
        wrapper: 'ms-0 flex flex-col items-center gap-1 text-center',
        icon: 'size-4',
        label: 'font-mono font-normal text-inherit',
        description: 'text-dimmed text-3xs',
      }"
    />
  </section>
</template>
