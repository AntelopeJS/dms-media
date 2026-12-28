import { h, shallowRef, toRaw } from "vue";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  allOf,
  clientMount,
  type RenderedNode,
  settle,
} from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";

vi.hoisted(() => {
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", { createElement: () => ({}) });
});

const { default: AssetThumb } =
  await import("../app/components/shared/AssetThumb.vue");
const { default: FileViewer } =
  await import("../app/components/file/FileViewer.vue");

const PREVIEW_BATCH_MS = 60;

const EDITED = "2026-10-02T10:00:00.000Z";

interface ObserverOptions {
  root: RenderedNode;
  rootMargin: string;
}
type Report = (
  entries: {
    isIntersecting: boolean;
    target: { getAttribute: () => string };
  }[],
) => void;

/** The tiles the filmstrip observes, by file id, each with what tells it that it came near or went away. */
const observed = new Map<
  string,
  { options: ObserverOptions; report: Report }
>();

class FakeIntersectionObserver {
  readonly #report: Report;
  readonly #options: ObserverOptions;

  constructor(report: Report, options: ObserverOptions) {
    this.#report = report;
    this.#options = options;
  }

  observe(tile: RenderedNode): void {
    observed.set(String(tile.attributes.get("data-id")), {
      options: this.#options,
      report: this.#report,
    });
  }

  disconnect(): void {
    observed.clear();
  }
}

beforeEach(() => {
  observed.clear();
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});
afterEach(() => vi.stubGlobal("IntersectionObserver", undefined));

const idsOf = (name: string, from: number, to: number) =>
  Array.from({ length: to - from }, (_, index) => `${name}-${from + index}`);

/** Mounts the viewer on the first of `ids`, a document, so that only the filmstrip asks for thumbnails. */
async function mountStrip(ids: string[]) {
  const asked: string[] = [];
  const siblings = shallowRef(ids.map((id) => mediaFile({ id })));
  const { root } = await clientMount(
    () =>
      h(FileViewer, {
        asset: mediaFile({ id: ids[0] ?? "", typeGroup: "document" }),
        siblings: siblings.value,
      }),
    {
      respond: ({ url, query }) => {
        if (!url.endsWith("/previews")) return {};
        const batch = String(query.ids).split(",");
        asked.push(...batch);
        return {
          previews: Object.fromEntries(
            batch.map((id) => [id, `https://media.test/${id}`]),
          ),
        };
      },
    },
  );
  return {
    siblings,
    root,
    /** Reports the tile of `id` as the browser does when the strip scrolls. */
    scroll: (id: string, isIntersecting: boolean) =>
      observed
        .get(id)
        ?.report([{ isIntersecting, target: { getAttribute: () => id } }]),
    /** The ids a thumbnail was asked for since the last call. */
    askedSince: async () => {
      await new Promise((done) => setTimeout(done, PREVIEW_BATCH_MS));
      await settle();
      return asked.splice(0);
    },
  };
}

it("asks only for the block of 100 thumbnails near the visible part of the filmstrip", async () => {
  const strip = await mountStrip(idsOf("near", 0, 250));
  expect(await strip.askedSince()).toEqual([]);
  strip.scroll("near-120", true);
  strip.scroll("near-30", false);
  expect(await strip.askedSince()).toEqual(idsOf("near", 100, 200));
  strip.scroll("near-121", true);
  expect(await strip.askedSince()).toEqual([]);
  strip.scroll("near-200", true);
  expect(await strip.askedSince()).toEqual(idsOf("near", 200, 250));
  expect(allOf(strip.root, "img")).toHaveLength(150);
});

it("looks for the thumbnails near the filmstrip itself, not near the window", async () => {
  const strip = await mountStrip(["root-1", "root-2"]);
  const filmstrip = allOf(strip.root, "UButton").find(
    (node) => node.attributes.get("data-id") === "root-1",
  )?.parent;
  const options = observed.get("root-1")?.options;
  expect(filmstrip && toRaw(options?.root) === filmstrip).toBe(true);
  expect(options?.rootMargin).toMatch(/[1-9]/);
});

it("asks again for a near thumbnail whose file changed, and for a far one once it comes near", async () => {
  const strip = await mountStrip(idsOf("edit", 0, 101));
  strip.scroll("edit-0", true);
  await strip.askedSince();
  strip.siblings.value = strip.siblings.value.map((file) => ({
    ...file,
    updatedAt: EDITED,
  }));
  expect(await strip.askedSince()).toEqual(idsOf("edit", 0, 100));
  strip.scroll("edit-100", true);
  expect(await strip.askedSince()).toEqual(["edit-100"]);
});

it("asks for a file that joins the filmstrip once it comes near", async () => {
  const strip = await mountStrip(["join-1", "join-2"]);
  strip.scroll("join-1", true);
  expect(await strip.askedSince()).toEqual(["join-1", "join-2"]);
  strip.siblings.value = [...strip.siblings.value, mediaFile({ id: "join-3" })];
  await settle();
  strip.scroll("join-3", true);
  expect(await strip.askedSince()).toEqual(["join-3"]);
});

it("asks at once for a thumbnail outside the filmstrip", async () => {
  const { root } = await clientMount(
    () => h(AssetThumb, { asset: mediaFile({ id: "tile" }) }),
    { respond: () => ({ previews: { tile: "https://media.test/tile" } }) },
  );
  await vi.waitFor(() => expect(allOf(root, "img")).toHaveLength(1));
  expect(observed.size).toBe(0);
});

it("asks for every thumbnail where the browser has no IntersectionObserver", async () => {
  Reflect.deleteProperty(globalThis, "IntersectionObserver");
  const strip = await mountStrip(["old-1", "old-2", "old-3"]);
  expect(await strip.askedSince()).toEqual(["old-1", "old-2", "old-3"]);
});
