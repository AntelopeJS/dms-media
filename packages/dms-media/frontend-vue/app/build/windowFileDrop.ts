import { useEventListener } from "@vueuse/core";

export function hasDraggedFiles(event: {
  dataTransfer: { types: readonly string[] } | null;
}): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

export interface WindowFileDropOptions {
  canDrop: () => boolean;
  onDrop: (files: File[]) => void | Promise<void>;
}

/** Tracks a window-wide file drag and forwards dropped files when dropping is allowed. */
export function useWindowFileDrop(options: WindowFileDropOptions) {
  const isDragging = ref(false);
  let dragDepth = 0;

  function onDragEnter(event: DragEvent): void {
    if (!hasDraggedFiles(event) || !options.canDrop()) return;
    dragDepth += 1;
    isDragging.value = true;
  }

  function onDragLeave(event: DragEvent): void {
    if (!hasDraggedFiles(event)) return;
    dragDepth = Math.max(dragDepth - 1, 0);
    if (dragDepth === 0) isDragging.value = false;
  }

  function onDragOver(event: DragEvent): void {
    if (hasDraggedFiles(event) && options.canDrop()) event.preventDefault();
  }

  function onDrop(event: DragEvent): void {
    dragDepth = 0;
    isDragging.value = false;
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (!files.length || !options.canDrop()) return;
    event.preventDefault();
    void options.onDrop(files);
  }

  const target = () => (typeof window === "undefined" ? undefined : window);
  useEventListener(target, "dragenter", onDragEnter);
  useEventListener(target, "dragleave", onDragLeave);
  useEventListener(target, "dragover", onDragOver);
  useEventListener(target, "drop", onDrop);

  return { isDragging };
}
