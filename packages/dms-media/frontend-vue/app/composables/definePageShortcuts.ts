import { useActiveElement } from "@vueuse/core";
import type { MaybeRefOrGetter, Ref } from "vue";

type ShortcutMap = Exclude<Parameters<typeof defineShortcuts>[0], Ref>;

function pressKeysOf(element: Element | null | undefined): string[] {
  if (element?.matches('button, [role="button"]')) return ["enter", " "];
  if (element?.matches("a[href]")) return ["enter"];
  return [];
}

/**
 * Page shortcuts that stand down while the keyboard is in a dialog or a menu,
 * so Escape, Enter and Space reach the overlay. An overlay that holds the
 * given element, like the picker holding its explorer, does not count for it.
 * Enter and Space also stay with a focused button, and Enter with a focused
 * link.
 */
export function definePageShortcuts(
  shortcuts: () => ShortcutMap,
  host?: MaybeRefOrGetter<Element | null | undefined>,
): void {
  const activeElement = useActiveElement();
  const isInOverlay = computed(() => {
    const active = activeElement.value;
    return (
      isFocusInsideOverlay(active) && !toValue(host)?.contains(active ?? null)
    );
  });
  defineShortcuts(
    computed(() => {
      if (isInOverlay.value) return {};
      const pressKeys = pressKeysOf(activeElement.value);
      return Object.fromEntries(
        Object.entries(shortcuts()).filter(([key]) => !pressKeys.includes(key)),
      );
    }),
  );
}
