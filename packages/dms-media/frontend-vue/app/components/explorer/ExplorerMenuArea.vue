<script setup lang="ts">
const { library, commands } = useExplorerContext();

const target = shallowRef<{ assetId?: string; folderId?: string }>();
const isOpen = ref(false);
let isDismissing = false;

const items = computed(() => {
  const { assetId, folderId } = target.value ?? {};
  if (folderId) {
    const folder =
      library.tree.foldersById.value.get(folderId) ??
      library.visibleFolders.value.find((entry) => entry.id === folderId);
    return folder ? commands.folderMenu(folder) : [];
  }
  const asset = library.listing.assets.value.find(
    (entry) => entry.id === assetId,
  );
  return asset ? commands.fileMenu(asset) : [];
});

function aim(event: Event): void {
  const row =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-asset-id], [data-folder-id]")
      : null;
  target.value = row
    ? { assetId: row.dataset.assetId, folderId: row.dataset.folderId }
    : undefined;
}

function onPointerDown(event: PointerEvent): void {
  isDismissing = isOpen.value && event.button === 0;
  if (event.pointerType !== "mouse") aim(event);
}

function onClick(event: MouseEvent): void {
  if (!isDismissing) return;
  isDismissing = false;
  isOpen.value = false;
  event.preventDefault();
  event.stopPropagation();
}

function onContextMenu(event: MouseEvent): void {
  aim(event);
  if (!target.value) event.stopPropagation();
}

function onOpenChange(open: boolean): void {
  isOpen.value = open && target.value !== undefined;
}
</script>

<template>
  <UContextMenu :open="isOpen" :items="items" @update:open="onOpenChange">
    <div
      @pointerdown.capture="onPointerDown"
      @click.capture="onClick"
      @contextmenu.capture="onContextMenu"
    >
      <slot />
    </div>
  </UContextMenu>
</template>
