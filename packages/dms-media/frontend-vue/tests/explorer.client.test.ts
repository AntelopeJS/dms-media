import { defineComponent, h, Suspense } from "vue";
import { expect, it, vi } from "vitest";
import { clientMount, only, settle, type } from "./fixtures/clientMount";
import { mediaFolder, mediaTree } from "./fixtures/mediaFolder";
import type { BackendRead } from "./fixtures/serverRender";
import Explorer from "../app/components/Explorer.vue";

vi.stubGlobal("window", {
  history: { state: null, replaceState: () => undefined },
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});
/** Where the explorer sends the browser. */
const goTo = vi.fn((_: { query: object }) => Promise.resolve());
vi.stubGlobal("useDmsRouter", () => ({ push: goTo, replace: goTo }));
const EMPTY_PAGE = { assets: [], total: 0, facets: {} };

/** The explorer at `query`, on the library `folders` gives, beside another reader of its tree. */
async function mountExplorer(
  query: string,
  folders = () => [mediaFolder({ id: "a" })],
) {
  const reads: BackendRead[] = [];
  let refreshTree: () => Promise<void> = () => Promise.resolve();
  const page = defineComponent({
    setup() {
      const tree = useApiData(MEDIA_READS.tree);
      refreshTree = () => tree.refresh();
      return () => h(Suspense, null, { default: () => h(Explorer) });
    },
  });
  const { root } = await clientMount(() => h(page), {
    url: `/modules/media/files${query}`,
    respond: (read) => {
      reads.push(read);
      return read.url.endsWith("/tree") ? mediaTree(folders()) : EMPTY_PAGE;
    },
  });
  return {
    root,
    reads,
    refreshTree: async () => {
      await refreshTree();
      await settle();
    },
  };
}

it("searches the words typed after a pause that follows a space", async () => {
  const { root, reads } = await mountExplorer("");
  const search = () => only(root, "UInput");
  const typeMore = (text: string) =>
    type(search(), `${search().attributes.get("model-value")}${text}`);
  const searched = () =>
    reads.flatMap(({ query }) => (query.q ? [String(query.q)] : []));
  await typeMore("red ");
  await vi.waitFor(() => expect(searched()).toEqual(["red"]));
  await settle();
  await typeMore("car");
  await vi.waitFor(() => expect(searched()).toEqual(["red", "red car"]));
});

it("says that the filters hide every file a search finds", async () => {
  const { root } = await mountExplorer("?q=red&type=video");
  const { attributes } = only(root, "DmsEmptyState");
  expect(attributes.get("title")).toBe("dms_media.empty.filters_title");
  expect(attributes.get("description")).toContain("red");
});
