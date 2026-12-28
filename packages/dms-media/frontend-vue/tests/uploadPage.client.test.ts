import { h, shallowRef, Suspense, type VNode } from "vue";
import { beforeEach, expect, it, vi } from "vitest";
import {
  allOf,
  clientMount,
  type RenderedNode,
  settle,
} from "./fixtures/clientMount";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import type { MediaTree } from "../app/types/media";
import DestinationDialog from "../app/components/dialogs/DestinationDialog.vue";
import UploadQueue from "../app/components/UploadQueue.vue";

const PAGE_URL = "/modules/media/uploads";
const LIBRARY = [mediaFolder({ id: "catalog" })];
const SPACE_LEFT = "dms_media.dialogs.destination.space_left";

type DialogProps = InstanceType<typeof DestinationDialog>["$props"];

const libraryChanges: (() => void)[] = [];

beforeEach(() => {
  libraryChanges.length = 0;
  vi.stubGlobal("usePageLiveRefresh", (reload: () => void) =>
    libraryChanges.push(reload),
  );
  vi.stubGlobal("window", {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    history: { state: null, replaceState: () => undefined },
    location: {
      href: `http://localhost${PAGE_URL}`,
      origin: "http://localhost",
    },
  });
});

/** The uploads page, its dialogs drawn beside it, each read of the full tree answered by `readTree`. */
async function mountPage(
  url: string,
  readTree: () => MediaTree | Promise<MediaTree>,
) {
  const dialog = shallowRef<VNode>();
  vi.stubGlobal("useOverlay", () => ({
    create: () => ({
      open: (props: DialogProps) => {
        dialog.value = h(DestinationDialog, props);
        return new Promise(() => undefined);
      },
    }),
  }));
  const reads: string[] = [];
  const { root } = await clientMount(
    () =>
      h("main", [
        h(Suspense, null, { default: () => h(UploadQueue) }),
        dialog.value,
      ]),
    {
      url,
      respond: (read) => {
        reads.push(read.url);
        return read.url.endsWith("/tree")
          ? readTree()
          : { folders: LIBRARY, maxUploadBytes: 1000, allowedMimetypes: ["*"] };
      },
    },
  );
  return { root, reads };
}

const textOf = (node: RenderedNode): string =>
  node.text + node.children.map(textOf).join("");

it("opens the destination dialog with the space left and the root's rights, once the full tree is in", async () => {
  const answers: ((tree: MediaTree) => void)[] = [];
  const { root } = await mountPage(
    `${PAGE_URL}?pick=1`,
    () => new Promise<MediaTree>((answer) => answers.push(answer)),
  );
  const isOpen = () => allOf(root, "UModal").length > 0;
  expect(isOpen()).toBe(false);
  answers[0]?.({
    ...mediaTree(LIBRARY),
    quotaBytes: 3000,
    root: { write: true, manage: true, fileCount: 1, size: 1000 },
  });
  await settle();
  expect(isOpen()).toBe(true);
  expect(textOf(root)).toContain(SPACE_LEFT);
  expect(
    allOf(root, "UButton").map((button) => button.attributes.get("label")),
  ).toContain("dms_media.actions.new_folder_root");
});

it("says why no folder can be chosen when the tree cannot be read", async () => {
  const presentError = vi.fn();
  vi.stubGlobal("useApiErrorPresenter", () => ({ presentError }));
  const failure = new Error("502");
  const { root } = await mountPage(`${PAGE_URL}?pick=1`, () => {
    throw failure;
  });
  expect(presentError).toHaveBeenCalledWith(failure, {
    fallbackKey: "dms_media.empty.error_title",
  });
  expect(allOf(root, "UModal")).toEqual([]);
});

it("follows the library's changes without counting its files", async () => {
  const { reads } = await mountPage(PAGE_URL, () => mediaTree(LIBRARY));
  expect(reads).toEqual(["/api/media/folders"]);
  for (const change of libraryChanges) change();
  await vi.waitFor(() => expect(reads.length).toBeGreaterThan(1));
  expect(reads).toEqual(["/api/media/folders", "/api/media/folders"]);
});
