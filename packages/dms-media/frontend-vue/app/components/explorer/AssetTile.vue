<script setup lang="ts">
import type { MediaAsset } from "../../types/media";
import AssetThumb from "../shared/AssetThumb.vue";

const props = defineProps<{ asset: MediaAsset }>();
const { library, commands } = useExplorerContext();
const interactions = useAssetInteractions();
const navigation = useAssetNavigation();
const layout = useExplorerLayout();
const drop = useExplorerDrop();
const format = useMediaFormat();
const { t } = useI18n();

const isSelected = computed(() => interactions.isSelected(props.asset));
const isDisabled = computed(() => interactions.isDisabled(props.asset));
const isDragged = computed(() =>
  drop.draggedIds.value.includes(props.asset.id),
);
const showCheck = computed(
  () =>
    interactions.hasSelection.value ||
    isSelected.value ||
    layout.opensOnTap.value,
);
const menu = computed(() => commands.fileMenu(props.asset));
const isBrowse = library.mode === "browse";
const folderPath = computed(() =>
  library.listing.location.value.kind === "folder"
    ? undefined
    : folderPathLabel(
        library.tree.foldersById.value.get(props.asset.folderId),
        library.tree.foldersById.value,
      ),
);
const label = computed(() =>
  [interactions.describe(props.asset), folderPath.value]
    .filter(Boolean)
    .join(", "),
);
</script>

<template>
  <UContextMenu :items="menu">
    <UTooltip
      :text="interactions.disabledReason(asset)"
      :disabled="!interactions.disabledReason(asset)"
    >
      <div
        class="group relative flex flex-col gap-1.5 rounded-lg p-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-(--dms-surface-card)"
        :class="[
          isSelected
            ? 'bg-(--dms-accent-tint) ring-primary ring-2'
            : 'hover:bg-(--dms-bg-muted) focus-visible:ring-primary',
          isDisabled && 'cursor-not-allowed opacity-40',
          isDragged && 'opacity-50',
        ]"
        role="option"
        :tabindex="navigation.tabIndexOf(asset)"
        :aria-label="label"
        :aria-selected="isSelected"
        :aria-disabled="isDisabled"
        :draggable="isBrowse"
        :data-asset-id="asset.id"
        @focus="navigation.onFocus(asset)"
        @click="interactions.onClick($event, asset)"
        @dblclick="interactions.onOpen(asset)"
        @contextmenu="interactions.onContextMenu(asset)"
        @keydown.enter.prevent="interactions.onOpen(asset)"
        @dragstart="drop.startAssetDrag($event, asset)"
        @dragend="drop.endAssetDrag()"
      >
        <div class="relative aspect-square overflow-hidden rounded-md">
          <AssetThumb :asset="asset" size="fill" />
          <span
            class="border-default absolute start-2 top-2 flex size-5 items-center justify-center rounded-sm border-thin transition-opacity"
            :class="[
              isSelected
                ? 'border-primary bg-(--ui-primary) text-(--ui-bg)'
                : 'bg-(--dms-surface-card)',
              showCheck
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
              isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
            ]"
            aria-hidden="true"
            @click.stop="!isDisabled && interactions.onCheck(asset)"
            @dblclick.stop
          >
            <UIcon v-if="isSelected" name="i-ph-check-bold" class="size-3.5" />
          </span>
          <span
            v-if="asset.effectiveVisibility === 'public'"
            class="absolute end-2 top-2 flex size-6 items-center justify-center rounded-pill bg-(--dms-surface-card)/90"
            :title="t('dms_media.visibility.public')"
          >
            <UIcon name="i-ph-globe" class="text-success size-3.5" />
          </span>
          <span
            v-if="asset.starred"
            class="absolute end-2 bottom-2 flex size-6 items-center justify-center rounded-pill bg-(--dms-surface-card)/90"
          >
            <UIcon name="i-ph-star-fill" class="text-warning size-3.5" />
          </span>
          <span
            v-if="asset.typeGroup === 'video'"
            class="absolute start-2 bottom-2 flex size-7 items-center justify-center rounded-pill bg-media-overlay/55 text-on-media-overlay"
          >
            <UIcon name="i-ph-play-fill" class="size-3.5" />
          </span>
        </div>
        <div class="min-w-0 px-0.5" aria-hidden="true">
          <p
            class="truncate text-md font-medium"
            :class="isSelected ? 'text-primary' : 'text-highlighted'"
            :title="asset.name"
          >
            {{ asset.name }}
          </p>
          <p
            v-if="folderPath"
            class="text-muted flex min-w-0 items-center gap-1 text-xs"
            :title="folderPath"
          >
            <UIcon name="i-ph-folder-simple" class="size-3 shrink-0" />
            <span class="truncate">{{ folderPath }}</span>
          </p>
          <p class="text-dimmed flex flex-wrap items-center gap-x-1.5 text-xs">
            <span class="font-label">{{ format.formatBytes(asset.size) }}</span>
            <span
              v-if="needsAltText(asset)"
              class="text-warning flex items-center gap-0.5"
            >
              <UIcon name="i-ph-text-aa" class="size-3.5" />
              {{ t("dms_media.markers.no_alt") }}
            </span>
            <span
              v-if="asset.matchedOn === 'alt'"
              class="text-primary uppercase"
              >{{ t("dms_media.search.matched_alt") }}</span
            >
          </p>
        </div>
      </div>
    </UTooltip>
  </UContextMenu>
</template>
