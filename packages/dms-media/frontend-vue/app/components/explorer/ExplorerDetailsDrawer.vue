<script setup lang="ts">
import type { MediaAsset } from "../../types/media";
import ExplorerInspector from "./ExplorerInspector.vue";

defineProps<{ steppedAsset?: MediaAsset }>();
</script>

<template>
  <ExplorerInspector :stepped-asset="steppedAsset" class="min-w-0 flex-1" />
</template>
