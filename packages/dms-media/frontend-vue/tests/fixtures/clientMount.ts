import { strict as assert } from "node:assert";
import * as vue from "vue";
import type { Component } from "vue";
import { z } from "zod";
import type { CropperChange } from "../../app/build/imageEditor/editorShapes";
import { type Backend, equipBrowserApp } from "./serverRender";

/** What the browser gives a listener, as far as the components read it. */
interface DomEvent {
  preventDefault: () => void;
  stopPropagation: () => void;
  target?: object;
}
type EventPayload = string | DomEvent | File[] | CropperChange;
type Listener = (payload: EventPayload) => void;

const attributeValue = z.union([z.string(), z.number(), z.boolean()]);

function isListener(value: unknown): value is Listener {
  return typeof value === "function";
}

export const DOM_EVENT: DomEvent = {
  preventDefault: () => undefined,
  stopPropagation: () => undefined,
};

/** An element, a text or a UI component's stub, as a mount rendered it. */
export interface RenderedNode {
  /** The tag, or the name of the DMS or Nuxt UI component the stub stands for. */
  tag: string;
  text: string;
  attributes: Map<string, z.infer<typeof attributeValue>>;
  listeners: Map<string, Listener>;
  children: RenderedNode[];
  parent: RenderedNode | null;
  /** What a component asks of its own element, which has no DOM to search. */
  querySelector: () => null;
  /** The nodes under this one that have the attribute of a `[name]` selector. */
  querySelectorAll: (selector: string) => RenderedNode[];
}

const createNode = (tag: string, text = ""): RenderedNode => {
  const node: RenderedNode = {
    tag,
    text,
    attributes: new Map(),
    listeners: new Map(),
    children: [],
    parent: null,
    querySelector: () => null,
    querySelectorAll: (selector) =>
      withDescendants(node).filter(({ attributes }) =>
        attributes.has(selector.slice(1, -1)),
      ),
  };
  return node;
};

function detach(node: RenderedNode): void {
  const siblings = node.parent?.children;
  siblings?.splice(siblings.indexOf(node), 1);
  node.parent = null;
}

/** Vue's renderer on plain objects: a browser build's mount, without a DOM. */
const renderer = vue.createRenderer<RenderedNode, RenderedNode>({
  createElement: (tag) => createNode(tag),
  createText: (text) => createNode("#text", text),
  createComment: () => createNode("#comment"),
  setText: (node, text) => {
    node.text = text;
  },
  setElementText: (node, text) => {
    node.children = [];
    node.text = text;
  },
  insert: (child, parent, anchor) => {
    if (child.parent) detach(child);
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    parent.children.splice(
      index < 0 ? parent.children.length : index,
      0,
      child,
    );
    child.parent = parent;
  },
  remove: detach,
  parentNode: (node) => node.parent,
  nextSibling: (node) =>
    node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  patchProp: (node, key, _previous, next) => {
    const attribute = attributeValue.safeParse(next);
    node.attributes.delete(key);
    node.listeners.delete(key);
    if (attribute.success) node.attributes.set(key, attribute.data);
    if (isListener(next)) node.listeners.set(key, next);
  },
});

/** A UI component's stub: a node of its name with every prop, listener and slot it was given. */
const stub = (name: string): Component =>
  vue.defineComponent({
    name,
    inheritAttrs: false,
    setup:
      (_, { slots, attrs }) =>
      () =>
        vue.h(
          name,
          attrs,
          Object.values(slots).flatMap((slot) => slot?.({}) ?? []),
        ),
  });

function withDescendants(node: RenderedNode): RenderedNode[] {
  return [node, ...node.children.flatMap(withDescendants)];
}

/** The nodes of `tag` under `root`, in order. */
export function allOf(root: RenderedNode, tag: string): RenderedNode[] {
  return withDescendants(root).filter((node) => node.tag === tag);
}

/** The one node of `tag`, with this label when given. */
export function only(
  root: RenderedNode,
  tag: string,
  label?: string,
): RenderedNode {
  const found = allOf(root, tag).filter(
    (node) => label === undefined || node.attributes.get("label") === label,
  );
  assert.equal(found.length, 1, `one <${tag}> labelled ${label ?? "anything"}`);
  const [node] = found;
  assert.ok(node);
  return node;
}

/** Calls the listener a node was given for `event`, as the browser or the UI component does, and waits for what it started. */
export async function fire(
  node: RenderedNode,
  event: string,
  payload: EventPayload = DOM_EVENT,
): Promise<void> {
  const listener = node.listeners.get(event);
  assert.ok(listener, `<${node.tag}> has ${event}`);
  listener(payload);
  await settle();
}

/** Types in a UI text control, through its `v-model`. */
export const type = (node: RenderedNode, value: string): Promise<void> =>
  fire(node, "onUpdate:modelValue", value);

/** Lets the pending answers, watchers and renders run. */
export async function settle(): Promise<void> {
  for (let round = 0; round < 8; round += 1) {
    await new Promise((done) => setTimeout(done, 0));
    await vue.nextTick();
  }
}

export interface ClientMount {
  root: RenderedNode;
  /** Goes to another address of the application, as a link does. */
  goTo: (url: string) => Promise<void>;
  unmount: () => void;
}

/** Mounts what `render` returns as a browser does, on the renderer's real data layer, answering each backend request with `respond`. */
export async function clientMount(
  render: () => vue.VNode,
  options: { url?: string; respond?: Backend } = {},
): Promise<ClientMount> {
  const root = createNode("#root");
  const app = renderer.createApp({ render });
  const { visit } = equipBrowserApp(app, stub, options);
  app.mount(root);
  await settle();
  return {
    root,
    goTo: async (url) => {
      visit(url);
      await settle();
    },
    unmount: () => app.unmount(),
  };
}
