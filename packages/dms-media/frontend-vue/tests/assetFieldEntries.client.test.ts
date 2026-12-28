import { defineComponent, h, ref } from "vue";
import { expect, it, onTestFinished, vi } from "vitest";
import { clientMount, settle } from "./fixtures/clientMount";
import { mediaFile } from "./fixtures/mediaFile";

const page = vi.hoisted(() => {
  const document = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    createElement: () => ({}),
  });
  const window = Object.assign(new EventTarget(), { document });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  return { window, document };
});

const { useAssetFieldEntries } =
  await import("../app/composables/useAssetFieldEntries");

const RELOAD_DELAY_MS = 120;

const focus = () => page.window.dispatchEvent(new Event("focus"));
const showOrHide = (state: "visible" | "hidden") => {
  page.document.visibilityState = state;
  page.document.dispatchEvent(new Event("visibilitychange"));
};

/** Mounts a field that holds `a` and `b`, and gives the files it read since the last call. */
async function mountField() {
  page.document.visibilityState = "visible";
  const read: string[] = [];
  let answer = Promise.resolve();
  const Field = defineComponent({
    setup() {
      const { entries } = useAssetFieldEntries(ref(["a", "b"]));
      return () => h("p", entries.value.map((entry) => entry.id).join());
    },
  });
  const { unmount } = await clientMount(() => h(Field), {
    respond: ({ url }) => {
      const id = url.split("/").at(-1) ?? "";
      read.push(id);
      return answer.then(() => ({ asset: mediaFile({ id }) }));
    },
  });
  onTestFinished(unmount);
  return {
    unmount,
    /** Leaves the reads from now on without an answer. */
    stall: () => {
      answer = new Promise(() => undefined);
    },
    readNow: () => read.splice(0),
    readSince: async () => {
      await new Promise((done) => setTimeout(done, RELOAD_DELAY_MS));
      await settle();
      return read.splice(0);
    },
  };
}

it("reads each file once when the tab comes back, and again the next time", async () => {
  const field = await mountField();
  expect(field.readNow()).toEqual(["a", "b"]);
  showOrHide("hidden");
  expect(await field.readSince()).toEqual([]);
  showOrHide("visible");
  focus();
  expect(await field.readSince()).toEqual(["a", "b"]);
  focus();
  showOrHide("visible");
  expect(await field.readSince()).toEqual(["a", "b"]);
});

it.each([
  ["the window gets the focus", focus],
  ["the page becomes visible", () => showOrHide("visible")],
])("reads each file once when only %s", async (_, happen) => {
  const field = await mountField();
  field.readNow();
  happen();
  expect(await field.readSince()).toEqual(["a", "b"]);
});

it("reads nothing when the page is hidden again before the delay ends", async () => {
  const field = await mountField();
  field.readNow();
  showOrHide("visible");
  page.document.visibilityState = "hidden";
  expect(await field.readSince()).toEqual([]);
});

it("reads each file again when the tab comes back before the last answers", async () => {
  const field = await mountField();
  field.readNow();
  field.stall();
  focus();
  expect(await field.readSince()).toEqual(["a", "b"]);
  focus();
  expect(await field.readSince()).toEqual(["a", "b"]);
});

it("reads nothing once the field is gone", async () => {
  const field = await mountField();
  field.readNow();
  focus();
  field.unmount();
  expect(await field.readSince()).toEqual([]);
});
