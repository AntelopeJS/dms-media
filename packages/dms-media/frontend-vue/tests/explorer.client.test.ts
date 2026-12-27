import { defineComponent, h, Suspense } from "vue";
import { assert, expect, it, vi } from "vitest";
import {
  allOf,
  clientMount,
  DOM_EVENT,
  fire,
  only,
  type RenderedNode,
  settle,
  type,
} from "./fixtures/clientMount";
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

const PARENT_AND_CHILD = () => [
  mediaFolder({ id: "a" }),
  mediaFolder({ id: "b", parentId: "a" }),
];

/** The ids of the folder tree's items, and the one Tab lands on. */
function folderTree(root: RenderedNode) {
  const items = allOf(root, "li").filter((node) =>
    node.attributes.has("data-tree-id"),
  );
  const idOf = (node: RenderedNode) => node.attributes.get("data-tree-id");
  return {
    ids: items.map(idOf),
    tabStops: items
      .filter((node) => node.attributes.get("tabindex") === 0)
      .map(idOf),
  };
}

it("keeps the current folder closed in the tree when the tree is read again", async () => {
  const { root, refreshTree } = await mountExplorer(
    "?folder=a",
    PARENT_AND_CHILD,
  );
  expect(folderTree(root).ids).toEqual(["root", "a", "b"]);
  const [arrow] = allOf(root, "span").filter(
    (node) =>
      node.attributes.has("aria-hidden") && node.listeners.has("onClick"),
  );
  assert(arrow);
  await fire(arrow, "onClick");
  expect(folderTree(root).ids).toEqual(["root", "a"]);
  await refreshTree();
  expect(folderTree(root).ids).toEqual(["root", "a"]);
});

it("gives Tab a place in the tree once the folder it was on is deleted", async () => {
  class TreeItem {
    readonly dataset = { treeId: "b" };
    closest(): this {
      return this;
    }
  }
  vi.stubGlobal("HTMLElement", TreeItem);
  let folders = PARENT_AND_CHILD();
  const { root, refreshTree } = await mountExplorer("?folder=a", () => folders);
  const [tree] = allOf(root, "ul").filter(
    (node) => node.attributes.get("role") === "tree",
  );
  assert(tree);
  await fire(tree, "onFocusin", { ...DOM_EVENT, target: new TreeItem() });
  expect(folderTree(root).tabStops).toEqual(["b"]);
  folders = folders.slice(0, 1);
  await refreshTree();
  expect(folderTree(root).tabStops).toEqual(["a"]);
});

it("keeps Recent sorted by name in the address, for a reload", async () => {
  await mountExplorer("?view=recent&sort=name&direction=asc&type=image");
  expect(goTo.mock.lastCall?.[0].query).toEqual({
    view: "recent",
    type: "image",
    sort: "name",
    direction: "asc",
  });
});
