import * as vue from "vue";
import { createSSRApp, h, type App, type Component } from "vue";
import { renderToString } from "vue/server-renderer";
import { vi } from "vitest";
import { z } from "zod";
import type { DmsPayload, DmsRequestKeyOptions } from "#dms/frontend-module";

const engine = await import("#dms/frontend-module");

type Query = NonNullable<DmsRequestKeyOptions["query"]>;

/** A backend request a render made. */
export interface BackendRead {
  url: string;
  method: string;
  query: Query;
  /** What a write sends. */
  body?: object;
}

export type Backend = (read: BackendRead) => object;

let backend: Backend = () => ({});
const reads: BackendRead[] = [];

/** The query a request was given, as the renderer keys its response: none when it had none. */
const givenQueries = new WeakMap<BackendRead, Query | undefined>();

const $authFetch = async (
  url: string,
  options: { method?: string; query?: Query; body?: object } = {},
) => {
  const read = {
    url,
    method: (options.method ?? "GET").toUpperCase(),
    query: options.query ?? {},
    body: options.body,
  };
  givenQueries.set(read, options.query);
  reads.push(read);
  return backend(read);
};

const noop = () => undefined;

/** The auto-imports, which templates reach through the application's global properties. */
const globalProviders: ((app: App) => void)[] = [];
function provideGlobal<T>(name: string, value: T): T {
  globalProviders.push((app) => {
    app.config.globalProperties[name] = value;
  });
  vi.stubGlobal(name, value);
  return value;
}

for (const [name, value] of Object.entries(vue))
  if (/^[a-z]/.test(name)) vi.stubGlobal(name, value);
for (const name of [
  "useDmsFetch",
  "useDmsAsyncData",
  "useDmsPagedData",
  "useDmsState",
  "useDmsRoute",
  "useDmsRouter",
] as const)
  provideGlobal(name, engine[name]);
const { useApiData, useApiPagedData } =
  await import("#dms-core/app/composables/auth/useApiData");
provideGlobal("useApiData", useApiData);
provideGlobal("useApiPagedData", useApiPagedData);
provideGlobal("useAuthFetch", () => ({ $authFetch }));
provideGlobal("useI18n", () => ({
  t: (key: string, params?: Record<string, string | number>) =>
    params ? `${key} ${Object.values(params).join(" ")}` : key,
  te: () => false,
  locale: vue.ref("en"),
}));
provideGlobal("useRegionalFormat", () => ({
  formatNumber: (value: number) => String(value),
}));
provideGlobal("useToast", () => ({ add: noop, remove: noop }));
provideGlobal("useConfirm", () => ({ confirm: async () => false }));
provideGlobal("useOverlay", () => ({
  create: () => ({ open: async () => undefined }),
}));
provideGlobal("useDrawer", () => ({ open: noop }));
provideGlobal("useApiErrorPresenter", () => ({
  presentError: noop,
  resolveError: () => null,
}));
provideGlobal("useUnsavedChanges", noop);
provideGlobal("usePageLiveRefresh", noop);
provideGlobal("defineShortcuts", noop);
const keyboard =
  await import("#dms-ui/app/composables/global/keyboardPlatform");
provideGlobal("useKeyboardPlatform", () => ({
  keyLabel: (key: string) =>
    keyboard.keyboardKeyLabel(key, keyboard.DEFAULT_KEYBOARD_PLATFORM),
  formatShortcut: (keys: readonly string[]) =>
    keyboard.formatKeyboardShortcut(keys, keyboard.DEFAULT_KEYBOARD_PLATFORM),
}));
provideGlobal("navigateDms", noop);
for (const util of [
  await import("#dms-core/app/utils/http-status"),
  await import("#dms-core/app/composables/useFieldErrors"),
  await import("#dms-core/app/composables/translation/useTranslation"),
])
  for (const [name, value] of Object.entries(util)) provideGlobal(name, value);
const own = import.meta.glob<object>([
  "../../app/composables/**/*.ts",
  "../../app/utils/**/*.ts",
]);
for (const load of Object.values(own))
  for (const [name, value] of Object.entries(await load()))
    provideGlobal(name, value);

/** The DMS's and Nuxt UI's components the module's templates use: each renders its default slot, its props as attributes. */
const UI_COMPONENTS = [
  "DmsCardPanel",
  "DmsCopyButton",
  "DmsEmptyState",
  "DmsEyebrowLabel",
  "DmsFieldRow",
  "DmsIconWell",
  "DmsInputTextarea",
  "DmsSaveStatus",
  "UBadge",
  "UButton",
  "UContextMenu",
  "UFormField",
  "UIcon",
  "UInput",
  "UKbd",
  "ULink",
  "UModal",
  "USkeleton",
  "UTooltip",
];

const attributeValue = z.union([z.string(), z.number(), z.boolean()]);

const uiStub = (name: string): Component =>
  vue.defineComponent({
    name,
    inheritAttrs: false,
    setup:
      (_, { slots, attrs }) =>
      () =>
        h(
          "div",
          {
            "data-stub": name,
            ...Object.fromEntries(
              Object.entries(attrs).filter(
                ([, value]) => attributeValue.safeParse(value).success,
              ),
            ),
          },
          Object.values(slots).flatMap((slot) => slot?.() ?? []),
        ),
  });

export interface ServerRender {
  html: string;
  payload: DmsPayload;
  /** Every backend request the render made, as `METHOD url?query`. */
  reads: string[];
  /**
   * What the payload hands the browser, by key: a `useApiData(url)` read as
   * `METHOD url?query`, a handler's read by its own key.
   */
  handed: string[];
}

const describeRead = (method: string, url: string, query: Query | null) => {
  const sent = Object.entries(query ?? {}).filter(
    ([, value]) => value !== undefined,
  );
  const search = new URLSearchParams(
    sent.map(([name, value]) => [name, String(value)]),
  ).toString();
  return `${method} ${url}${search ? `?${search}` : ""}`;
};

/** The payload key a `useApiData(url)` read's response is handed over under. */
const fetchKey = (read: BackendRead) =>
  engine.dmsRequestKey(read.url, {
    method: read.method,
    query: givenQueries.get(read),
  });

/** A payload key, as `describeRead` writes the request it answers for `$dmsfetch` keys. */
function handedKey(key: string, made: BackendRead[]): string {
  const read = made.find((candidate) => fetchKey(candidate) === key);
  return read ? describeRead(read.method, read.url, read.query) : key;
}

/** What the module's blocks are rendered with: the files a field holds. */
export type RenderProps = Record<string, string[]>;

/**
 * Server render of the module's blocks on the renderer's real data layer
 * (`#dms/frontend-module`) and the DMS's real `useApiData`, as the generated
 * application runs them: what each render reads from the backend, and what it
 * hands the browser with the page. Renders `component` with `props` as a
 * server renders the page `url`, answering each backend request with `respond`.
 */
export async function serverRender(
  component: Component,
  props: RenderProps = {},
  options: { url?: string; respond?: Backend } = {},
): Promise<ServerRender> {
  backend = options.respond ?? (() => ({}));
  reads.length = 0;
  const runtime = engine.createDmsFrontendRuntime(undefined, {}, true);
  runtime.route.fullPath = options.url ?? "/";
  const app = createSSRApp({ render: () => h(component, props) });
  engine.provideDmsFrontendRuntime(app, runtime);
  equip(app);
  const html = await renderToString(app);
  const payload = engine.serializeDmsPayload(runtime);
  return {
    html,
    payload,
    reads: reads.map((read) => describeRead(read.method, read.url, read.query)),
    handed: Object.keys({ ...payload.data, ...payload.errors }).map((key) =>
      handedKey(key, reads),
    ),
  };
}

/** Prepares `app` as the browser application at `url`, `stub` standing for each UI component; `visit` moves it to another address. */
export function equipBrowserApp(
  app: App,
  stub: (name: string) => Component,
  options: { url?: string; respond?: Backend } = {},
) {
  backend = options.respond ?? (() => ({}));
  reads.length = 0;
  const runtime = engine.createDmsFrontendRuntime(undefined, {}, false);
  const visit = (url: string) => {
    const { pathname, searchParams } = new URL(url, "http://localhost");
    Object.assign(runtime.route, {
      fullPath: url,
      path: pathname,
      query: Object.fromEntries(searchParams),
    });
  };
  visit(options.url ?? "/");
  engine.provideDmsFrontendRuntime(app, runtime);
  equip(app, stub);
  return { visit };
}

function equip(app: App, stub = uiStub): void {
  for (const name of UI_COMPONENTS) app.component(name, stub(name));
  for (const provide of globalProviders) provide(app);
  app.config.warnHandler = noop;
}

/** What `inBrowserApp` gives back: what `setup` returned, and the backend requests made so far. */
export interface BrowserApp<T> {
  result: T;
  /** Every backend request made so far, as `METHOD url?query`. */
  reads: () => string[];
}

/**
 * Runs `setup` as a browser application runs a call outside any component, on
 * the renderer's real data layer, answering each backend request with
 * `respond`.
 */
export function inBrowserApp<T>(
  setup: () => T,
  respond: Backend = () => ({}),
): BrowserApp<T> {
  backend = respond;
  reads.length = 0;
  const runtime = engine.createDmsFrontendRuntime(undefined, {}, false);
  const app = vue.createApp({ render: () => null });
  engine.provideDmsFrontendRuntime(app, runtime);
  return {
    result: app.runWithContext(setup),
    reads: () =>
      reads.map((read) => describeRead(read.method, read.url, read.query)),
  };
}

/** What `suspendedMount` gives back. */
export interface SuspendedMount {
  /** Whether the Suspense waited for the component: it was not shown at once. */
  waited: boolean;
  /** The backend requests made before the Suspense showed it, as `METHOD url?query`. */
  readsBeforeShown: string[];
}

/** Vue's renderer on bare objects: a browser mount and its Suspense, without a DOM. */
const blankRenderer = vue.createRenderer<object, object>({
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText: noop,
  setElementText: noop,
  insert: noop,
  remove: noop,
  parentNode: () => null,
  nextSibling: () => null,
  patchProp: noop,
});

/**
 * Mounts `component` as a client navigation does, on the renderer's browser
 * data layer with nothing read before, under the page's Suspense: whether the
 * page waits for it, and what it read by the time it is shown. The test build
 * compiles components for the server, so it renders nothing: the markup is
 * `serverRender`'s to check.
 */
export async function suspendedMount(
  component: Component,
  options: { respond?: Backend } = {},
): Promise<SuspendedMount> {
  backend = options.respond ?? (() => ({}));
  reads.length = 0;
  const runtime = engine.createDmsFrontendRuntime(undefined, {}, false);
  let waited = false;
  let shown: (readsBeforeShown: string[]) => void = noop;
  const isShown = new Promise<string[]>((resolve) => {
    shown = resolve;
  });
  const app = blankRenderer.createApp({
    render: () =>
      h(
        vue.Suspense,
        {
          onPending: () => {
            waited = true;
          },
          onResolve: () =>
            shown(
              reads.map((read) =>
                describeRead(read.method, read.url, read.query),
              ),
            ),
        },
        { default: () => h(component) },
      ),
  });
  engine.provideDmsFrontendRuntime(app, runtime);
  app.provide(vue.ssrContextKey, {});
  equip(app);
  vi.stubGlobal("window", {
    addEventListener: noop,
    removeEventListener: noop,
    history: { state: null, replaceState: noop },
  });
  try {
    app.mount({});
    const readsBeforeShown = await isShown;
    app.unmount();
    return { waited, readsBeforeShown };
  } finally {
    vi.stubGlobal("window", undefined);
  }
}
