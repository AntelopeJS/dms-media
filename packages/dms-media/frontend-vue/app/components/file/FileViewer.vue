<script setup lang="ts">
import { useIntersectionObserver } from "@vueuse/core";
import type { MediaAsset } from "../../types/media";
import AssetThumb from "../shared/AssetThumb.vue";

const props = defineProps<{ asset: MediaAsset; siblings: MediaAsset[] }>();
const emit = defineEmits<{ open: [string]; fullscreen: [] }>();
const assetLink = useAssetLink();
const format = useMediaFormat();
const { t } = useI18n();
const content = useShownContent(() => props.asset);
const filmstrip = useTemplateRef<HTMLElement>("filmstrip");
const VIEWER_HEIGHT_VH = 60;
/** The filmstrip's thumbnails are asked for this many at a time, what one request takes: scrolling through all of them sends no more requests than asking for all at once. */
const THUMB_BLOCK_SIZE = 100;
/** How far past each end of the filmstrip a thumbnail is asked for, so that it is there before it scrolls into view. */
const FILMSTRIP_MARGIN = "0px 300%";
/** The files whose thumbnail came near the visible part of the filmstrip, with the rest of their blocks. */
const nearIds = reactive(new Set<string>());

function rememberNear(entries: IntersectionObserverEntry[]): void {
  for (const { isIntersecting, target } of entries) {
    const id = target.getAttribute("data-id");
    const index = props.siblings.findIndex((sibling) => sibling.id === id);
    if (!isIntersecting || index < 0) continue;
    const start = index - (index % THUMB_BLOCK_SIZE);
    for (const near of props.siblings.slice(start, start + THUMB_BLOCK_SIZE))
      nearIds.add(near.id);
  }
}

const { isSupported: canHold } = useIntersectionObserver(
  () =>
    props.siblings.length > 1
      ? [...(filmstrip.value?.querySelectorAll<HTMLElement>("[data-id]") ?? [])]
      : [],
  rememberNear,
  { root: filmstrip, rootMargin: FILMSTRIP_MARGIN },
);

const reservedPhotoSize = computed(() => {
  const { width, height, typeGroup } = props.asset;
  if (typeGroup !== "image" || !width || !height) return undefined;
  const ratio = width / height;
  return {
    aspectRatio: ratio,
    width: `min(100%, ${width}px, ${VIEWER_HEIGHT_VH * ratio}vh)`,
  };
});

watch(
  () => props.asset.id,
  async (id) => {
    await nextTick();
    filmstrip.value
      ?.querySelector(`[data-id="${id}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  },
  { immediate: true },
);
</script>

<template>
  <div class="dms-card flex min-h-0 flex-col overflow-hidden">
    <div
      class="relative flex min-h-105 flex-1 items-center justify-center bg-(image:--dms-dot-grid-image) [background-size:16px_16px] p-6"
    >
      <video
        v-if="content.kind === 'video' && content.url"
        :src="content.url"
        controls
        class="max-h-[60vh] max-w-full rounded-md"
      />
      <img
        v-else-if="content.kind === 'image' && content.url"
        :src="content.url"
        :alt="asset.alt || ''"
        class="max-h-[60vh] max-w-full rounded-md object-scale-down shadow-lg"
        :style="reservedPhotoSize"
      />
      <iframe
        v-else-if="content.kind === 'frame' && content.url"
        :src="content.url"
        :title="asset.name"
        class="border-default h-[60vh] w-full rounded-md border-thin bg-default"
      />
      <pre
        v-else-if="content.kind === 'text' && content.text !== undefined"
        class="border-default text-default h-[60vh] w-full overflow-auto rounded-(--dms-radius-card) border-(length:--dms-card-border-width) bg-(--dms-surface-card) p-4 font-mono text-xs whitespace-pre-wrap">{{ content.text }}<template v-if="content.isTruncated">…</template></pre>
      <AssetThumb v-else :asset="asset" size="lg" />
      <div class="absolute end-3 top-3 flex gap-2">
        <UButton
          v-if="content.kind === 'frame' || content.kind === 'text'"
          icon="i-ph-arrow-square-out"
          color="neutral"
          variant="outline"
          size="sm"
          :label="t('dms_media.asset_link.open_in_new_tab')"
          @click="assetLink.openInNewTab(asset)"
        />
        <UButton
          icon="i-ph-arrows-out-simple"
          color="neutral"
          variant="outline"
          size="sm"
          square
          :aria-label="t('dms_media.file.fullscreen')"
          @click="emit('fullscreen')"
        />
      </div>
    </div>
    <div
      class="border-default text-muted flex flex-wrap items-center gap-3 border-t-thin px-4 py-2 text-xs"
    >
      <span class="font-label">
        <template v-if="asset.width"
          >{{ format.formatDimensions(asset.width, asset.height) }} ·
        </template>
        {{ format.formatBytes(asset.size) }} ·
        {{ extensionOf(asset).toUpperCase() }}
      </span>
      <span class="ms-auto flex items-center gap-1 max-sm:hidden">
        <UKbd value="arrowleft" size="sm" /><UKbd
          value="arrowright"
          size="sm"
        />{{ t("dms_media.file.navigate_hint") }}
        <UKbd value="space" size="sm" class="ms-2" />{{
          t("dms_media.file.fullscreen")
        }}
      </span>
    </div>
    <div
      v-if="siblings.length > 1"
      ref="filmstrip"
      class="border-default flex gap-2 overflow-x-auto border-t-thin p-2"
    >
      <UButton
        v-for="sibling in siblings"
        :key="sibling.id"
        color="neutral"
        variant="link"
        :data-id="sibling.id"
        class="shrink-0 overflow-hidden rounded-md"
        :class="
          sibling.id === asset.id
            ? 'ring-primary ring-2'
            : 'opacity-70 hover:opacity-100'
        "
        :aria-label="sibling.name"
        :aria-current="sibling.id === asset.id"
        @click="emit('open', sibling.id)"
      >
        <AssetThumb
          :asset="sibling"
          size="md"
          :is-held="canHold && !nearIds.has(sibling.id)"
        />
      </UButton>
    </div>
  </div>
</template>
