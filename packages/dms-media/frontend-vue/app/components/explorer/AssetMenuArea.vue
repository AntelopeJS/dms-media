<script setup lang="ts">
const { library, commands } = useExplorerContext();

const assetId = ref<string>();
const isOpen = ref(false);

const items = computed(() => {
  const asset = library.listing.assets.value.find(
    (entry) => entry.id === assetId.value,
  );
  return asset ? commands.fileMenu(asset) : [];
});

function aim(event: Event): void {
  const file =
    event.target instanceof Element
      ? event.target.closest<HTMLElement>("[data-asset-id]")
      : null;
  assetId.value = file?.dataset.assetId;
}

function onPointerDown(event: PointerEvent): void {
  if (event.pointerType !== "mouse") aim(event);
}

function onContextMenu(event: MouseEvent): void {
  aim(event);
  if (!assetId.value) event.stopPropagation();
}

function onOpenChange(open: boolean): void {
  isOpen.value = open && assetId.value !== undefined;
}
</script>

<template>
  <UContextMenu :open="isOpen" :items="items" @update:open="onOpenChange">
    <div
      @pointerdown.capture="onPointerDown"
      @contextmenu.capture="onContextMenu"
    >
      <slot />
    </div>
  </UContextMenu>
</template>
