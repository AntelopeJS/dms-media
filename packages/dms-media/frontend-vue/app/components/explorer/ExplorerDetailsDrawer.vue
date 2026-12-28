<script setup lang="ts">
import type { MediaAsset } from "../../types/media";
import ExplorerInspector from "./ExplorerInspector.vue";

defineProps<{ steppedAsset?: MediaAsset }>();

const inspector = useTemplateRef("inspector");

/**
 * Moves the focus into the DMS drawer, which leaves it on the file behind,
 * where J and K do not step. Called a task after the mount, once the drawer
 * has noted where to give the focus back.
 */
function takeFocus(): void {
  const panel: unknown = inspector.value?.$el;
  if (!(panel instanceof HTMLElement)) return;
  panel.closest<HTMLElement>('[role="dialog"]')?.focus({ preventScroll: true });
}

onMounted(() => setTimeout(takeFocus));
</script>

<template>
  <ExplorerInspector
    ref="inspector"
    :stepped-asset="steppedAsset"
    class="min-w-0 flex-1"
  />
</template>
