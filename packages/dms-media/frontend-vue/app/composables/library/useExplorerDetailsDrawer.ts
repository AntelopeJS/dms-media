import type {
  DrawerInstance,
  DrawerRowHeader,
} from "#dms-ui/app/composables/containers/types";
import ExplorerDetailsDrawer from "../../components/explorer/ExplorerDetailsDrawer.vue";
import type { ExplorerContext } from "./useExplorerCommands";
import type { ExplorerLayout } from "./useExplorerLayout";

/** What the details drawer reads of the explorer's library: its mode, the files shown and the selection. */
interface DetailsDrawerLibrary {
  mode: ExplorerContext["library"]["mode"];
  listing: Pick<ExplorerContext["library"]["listing"], "assets">;
  selection: Pick<
    ExplorerContext["library"]["selection"],
    "focusedAsset" | "select"
  >;
}

/**
 * Below the width that keeps the details beside the files, shows them in the
 * DMS drawer while `layout.isDetailsDrawerOpen` is on. The drawer reads the
 * explorer's own library, so it follows the selection; closing it turns the
 * state off, and a wider explorer puts it away until it narrows again.
 *
 * On a single file, the DMS's row header names it with its place among the
 * files shown: previous / next (and J / K) select the neighbouring file, as
 * the arrows do in the explorer. In a picker they show the neighbouring file
 * and leave the choice as it is, until the choice changes or the drawer closes.
 */
export function useExplorerDetailsDrawer(
  layout: ExplorerLayout,
  library: DetailsDrawerLibrary,
): void {
  const { open } = useDrawer();
  const { t } = useI18n();
  const { listing, selection } = library;
  const steppedId = ref<string | null>(null);
  const steppedAsset = computed(() =>
    listing.assets.value.find((asset) => asset.id === steppedId.value),
  );
  let drawer: DrawerInstance | null = null;

  function stepTo(index: number): void {
    const target = listing.assets.value[index];
    if (!target) return;
    if (library.mode === "pick") steppedId.value = target.id;
    else selection.select(target.id, { extend: false, toggle: false });
  }

  const rowHeader = computed<DrawerRowHeader>(() => {
    const asset = steppedAsset.value ?? selection.focusedAsset.value;
    const assets = listing.assets.value;
    const index = asset
      ? assets.findIndex((entry) => entry.id === asset.id)
      : -1;
    if (!asset || index < 0) return {};
    return {
      title: asset.name,
      navigation: {
        index,
        total: assets.length,
        hasPrev: index > 0,
        hasNext: index < assets.length - 1,
        prev: () => stepTo(index - 1),
        next: () => stepTo(index + 1),
      },
    };
  });

  function show(): void {
    if (drawer) return;
    const instance = open({
      direction: "right",
      title: t("dms_media.explorer.details"),
      component: ExplorerDetailsDrawer,
      rowHeader: rowHeader.value,
    });
    drawer = instance;
    void instance.result.finally(() => {
      if (drawer !== instance) return;
      drawer = null;
      layout.isDetailsDrawerOpen.value = false;
    });
  }

  function hide(): void {
    const instance = drawer;
    drawer = null;
    instance?.close();
  }

  const isShown = computed(
    () => layout.isDetailsDrawerOpen.value && !layout.hasInlineDetails.value,
  );
  watch(isShown, (shown) => {
    steppedId.value = null;
    if (shown) show();
    else hide();
  });
  watch(
    () => selection.focusedAsset.value?.id,
    () => (steppedId.value = null),
  );
  watch(rowHeader, (header) =>
    drawer?.patch({
      rowHeader: header,
      componentOptions: { steppedAsset: steppedAsset.value },
    }),
  );
  onScopeDispose(hide);
}
