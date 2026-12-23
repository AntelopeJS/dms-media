<script setup lang="ts">
import type { MediaFolder } from "../../types/media";
import FolderGlyph from "../shared/FolderGlyph.vue";
import FolderMarkers from "../shared/FolderMarkers.vue";

const props = defineProps<{
  folder: MediaFolder;
  tabindex: 0 | -1;
  menuLabel: string;
  isMenuOpen: boolean;
}>();
const emit = defineEmits<{ focus: []; toggleMenu: [button: HTMLElement] }>();
const { library } = useExplorerContext();
const layout = useExplorerLayout();
const drop = useExplorerDrop();
const format = useMediaFormat();
const { t } = useI18n();

/** In the picker or on a touch screen, one tap opens a folder: selecting one serves nothing there. */
const opensOnClick = computed(
  () => library.mode === "pick" || layout.opensOnTap.value,
);
const isFocused = computed(
  () => library.selection.focusedFolderId.value === props.folder.id,
);

function onClick(): void {
  if (opensOnClick.value) return void library.openFolder(props.folder.id);
  library.selection.focusFolder(props.folder.id);
}

function toggleMenu(event: Event): void {
  if (event.currentTarget instanceof HTMLElement)
    emit("toggleMenu", event.currentTarget);
}
</script>

<template>
  <div
    class="border-default group relative flex items-center rounded-md border-thin text-sm transition-colors"
    :class="[
      isFocused
        ? 'bg-(--dms-accent-tint) border-primary'
        : 'hover:bg-(--dms-bg-muted)',
      drop.hoverFolderId.value === folder.id && 'ring-primary ring-2',
    ]"
    role="listitem"
    :data-folder-id="folder.id"
    :draggable="drop.canDragFolder(folder)"
    @dragstart="drop.startFolderDrag($event, folder)"
    @dragend="drop.endAssetDrag()"
    @dragover="drop.onFolderDragOver($event, folder)"
    @dragleave="drop.onFolderDragLeave(folder)"
    @drop="drop.onFolderDrop($event, folder)"
  >
    <div
      class="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md py-2.5 ps-3 pe-1 outline-none focus-visible:ring-2 focus-visible:ring-(--ui-primary)"
      role="button"
      data-folder-card
      :tabindex="tabindex"
      :aria-pressed="opensOnClick ? undefined : isFocused"
      @focus="emit('focus')"
      @click="onClick"
      @dblclick="library.openFolder(folder.id)"
      @keydown.enter.prevent="library.openFolder(folder.id)"
    >
      <FolderGlyph :folder="folder" />
      <span class="text-highlighted min-w-0 flex-1 truncate font-medium">{{
        folder.name
      }}</span>
      <FolderMarkers :folder="folder" />
      <span
        v-if="!folder.shell"
        class="text-dimmed font-label text-xs"
        :title="
          t(
            'dms_media.explorer.count_with_subfolders',
            { count: format.formatNumber(folder.fileCount) },
            folder.fileCount,
          )
        "
      >
        {{ format.formatNumber(folder.fileCount) }}
      </span>
    </div>
    <UButton
      icon="i-ph-dots-three"
      color="neutral"
      variant="ghost"
      size="xs"
      square
      class="me-1.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-100"
      :tabindex="tabindex"
      :aria-label="menuLabel"
      aria-haspopup="menu"
      :aria-expanded="isMenuOpen"
      @click="toggleMenu"
      @keydown.enter.space.down.prevent="toggleMenu"
    />
  </div>
</template>
