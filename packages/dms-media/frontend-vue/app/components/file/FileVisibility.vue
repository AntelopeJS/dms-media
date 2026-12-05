<script setup lang="ts">
import type {
  AssetVisibility,
  MediaAsset,
  MediaFolder,
} from "../../types/media";

const props = defineProps<{
  asset: MediaAsset;
  folder: MediaFolder;
  canChange: boolean;
}>();
const emit = defineEmits<{ change: [AssetVisibility] }>();
const { t } = useI18n();
const group = useId();

const options = computed(() => [
  {
    value: "inherit" as const,
    icon: VISIBILITY_ICONS.inherit,
    label: t("dms_media.visibility_choice.inherit.label"),
    description: t("dms_media.file.inherit_detail", {
      name: props.folder.name,
      visibility: t(
        `dms_media.visibility.${props.folder.visibility}`,
      ).toLowerCase(),
    }),
  },
  {
    value: "public" as const,
    icon: VISIBILITY_ICONS.public,
    label: t("dms_media.visibility_choice.public.label"),
    description: t("dms_media.visibility_choice.public.description"),
  },
  {
    value: "private" as const,
    icon: VISIBILITY_ICONS.private,
    label: t("dms_media.visibility_choice.private.label"),
    description: t("dms_media.visibility_choice.private.description"),
  },
]);

const picked = ref<string | number>();
const shown = computed(() => picked.value ?? props.asset.visibility);

async function choose(value: string | number | undefined): Promise<void> {
  const option = options.value.find((entry) => entry.value === value);
  if (!option) return;
  picked.value = option.value;
  emit("change", option.value);
  await nextTick();
  picked.value = undefined;
}
</script>

<template>
  <div
    class="flex flex-col gap-2"
    role="radiogroup"
    :aria-label="t('dms_media.columns.visibility')"
  >
    <DmsRadioRow
      v-for="option in options"
      :key="option.value"
      :model-value="shown"
      :value="option.value"
      :name="group"
      :disabled="!canChange"
      @update:model-value="choose"
    >
      <template #leading>
        <UIcon :name="option.icon" class="size-4" />
      </template>
      <template #label>{{ option.label }}</template>
      <template #description>{{ option.description }}</template>
    </DmsRadioRow>
    <p v-if="!canChange" class="text-dimmed flex items-center gap-1 text-xs">
      <UIcon name="i-ph-lock-simple" class="size-3.5" />{{
        t("dms_media.file.visibility_locked")
      }}
    </p>
  </div>
</template>
