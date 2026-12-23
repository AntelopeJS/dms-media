<script setup lang="ts">
import type { MediaAsset } from "../../types/media";

const props = defineProps<{ asset: MediaAsset }>();
const { commands } = useExplorerContext();
const { t } = useI18n();

const wasOpened = ref(false);
const items = computed(() =>
  wasOpened.value ? commands.fileMenu(props.asset) : [],
);
</script>

<template>
  <UDropdownMenu :items="items" @update:open="wasOpened = true">
    <UButton
      icon="i-ph-dots-three"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      tabindex="-1"
      :aria-label="t('dms_media.actions.more')"
      @click.stop
      @keydown.enter.space.stop
    />
  </UDropdownMenu>
</template>
