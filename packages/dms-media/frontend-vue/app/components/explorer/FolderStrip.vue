<script setup lang="ts">
import type { MediaFolder } from "../../types/media";
import ExplorerMenuArea from "./ExplorerMenuArea.vue";
import FolderCard from "./FolderCard.vue";

const props = defineProps<{ folders: MediaFolder[] }>();
const { commands } = useExplorerContext();
const { t } = useI18n();
const focusedIndex = ref(0);
const CARD_SELECTOR = "[data-folder-card]";
const openedBy = shallowRef<{ button: HTMLElement; folderId: string }>();
const isMenuOpen = ref(false);

const menuFolder = computed(() =>
  props.folders.find((folder) => folder.id === openedBy.value?.folderId),
);
const menuContent = computed(() => {
  const button = openedBy.value?.button;
  return {
    reference: button,
    onInteractOutside: (event: Event) => {
      if (event.target instanceof Node && button?.contains(event.target))
        event.preventDefault();
    },
    onCloseAutoFocus: () => button?.focus(),
  };
});

function hasOpenMenu(folder: MediaFolder): boolean {
  return isMenuOpen.value && openedBy.value?.folderId === folder.id;
}

function toggleMenu(button: HTMLElement, folder: MediaFolder): void {
  const isOpening = !hasOpenMenu(folder);
  openedBy.value = { button, folderId: folder.id };
  isMenuOpen.value = isOpening;
}

function menuLabelOf(folder: MediaFolder): string {
  return t("dms_media.actions.folder_more", { name: folder.name });
}

function tabIndexOf(index: number): 0 | -1 {
  return index === Math.min(focusedIndex.value, props.folders.length - 1)
    ? 0
    : -1;
}

function onKeydown(event: KeyboardEvent): void {
  if (!isGridKey(event.key) || event.altKey || event.metaKey || event.ctrlKey)
    return;
  const { currentTarget } = event;
  if (!(currentTarget instanceof HTMLElement)) return;
  const cards = Array.from(
    currentTarget.querySelectorAll<HTMLElement>(CARD_SELECTOR),
  );
  const current = cards.findIndex((card) => card === document.activeElement);
  const next = gridIndexAfter(
    event.key,
    current,
    cards.length,
    gridColumnsOf(cards),
  );
  event.preventDefault();
  if (next === undefined) return;
  focusedIndex.value = next;
  focusInView(cards[next]);
}
</script>

<template>
  <section v-if="folders.length" class="flex flex-col gap-2">
    <DmsEyebrowLabel
      :label="`${t('dms_media.explorer.folders')} · ${folders.length}`"
      tone="muted"
    />
    <ExplorerMenuArea>
      <div
        class="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2"
        role="list"
        :aria-label="t('dms_media.explorer.folders')"
        @keydown="onKeydown"
      >
        <FolderCard
          v-for="(folder, index) in folders"
          :key="folder.id"
          :folder="folder"
          :tabindex="tabIndexOf(index)"
          :menu-label="menuLabelOf(folder)"
          :is-menu-open="hasOpenMenu(folder)"
          @focus="focusedIndex = index"
          @toggle-menu="toggleMenu($event, folder)"
        />
      </div>
    </ExplorerMenuArea>
    <UDropdownMenu
      v-if="menuFolder"
      v-model:open="isMenuOpen"
      :items="commands.folderMenu(menuFolder)"
      :content="menuContent"
    >
      <span hidden>{{ menuLabelOf(menuFolder) }}</span>
    </UDropdownMenu>
  </section>
</template>
