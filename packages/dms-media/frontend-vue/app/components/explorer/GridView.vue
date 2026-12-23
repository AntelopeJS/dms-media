<script setup lang="ts">
import type { MediaAsset } from "../../types/media";
import ExplorerMenuArea from "./ExplorerMenuArea.vue";
import AssetTile from "./AssetTile.vue";

defineProps<{ assets: MediaAsset[] }>();
const { library } = useExplorerContext();
const interactions = useAssetInteractions();
const navigation = useAssetNavigation();
const { prefs } = useMediaPrefs();
const { t } = useI18n();

const columns = computed(() => {
  const tile = `${prefs.value.tileSize}px`;
  return `repeat(auto-fill, min(${tile}, calc(50% - 4px)))`;
});
</script>

<template>
  <section v-if="assets.length" class="flex flex-col gap-2">
    <DmsEyebrowLabel :label="t('dms_media.explorer.files')" tone="muted" />
    <ExplorerMenuArea>
      <div
        class="grid gap-2"
        role="listbox"
        :aria-multiselectable="library.remaining !== 1"
        :aria-label="t('dms_media.explorer.files')"
        :style="{ gridTemplateColumns: columns }"
        @keydown="navigation.onKeydown"
      >
        <template v-for="asset in assets" :key="asset.id">
          <AssetTile v-if="library.mode === 'browse'" :asset="asset" />
          <UTooltip
            v-else
            :text="interactions.disabledReason(asset)"
            :disabled="!interactions.disabledReason(asset)"
          >
            <AssetTile :asset="asset" />
          </UTooltip>
        </template>
      </div>
    </ExplorerMenuArea>
  </section>
</template>
