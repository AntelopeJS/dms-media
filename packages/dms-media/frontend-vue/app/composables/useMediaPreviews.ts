import type { MediaAsset } from "../types/media";

const PREVIEW_LIFETIME_MS = 11 * 60 * 60 * 1000;
const BATCH_DELAY_MS = 30;
const MAX_BATCH = 200;

type PreviewedAsset = Pick<MediaAsset, "id" | "typeGroup" | "updatedAt">;

interface CachedPreview {
  url: string;
  /** The file's `updatedAt` the thumbnail was asked for. */
  version: string;
  /** The read that brought it: a later read has a higher number. */
  read: number;
  expiresAt: number;
}

const cache = reactive(new Map<string, CachedPreview>());
/** The files to ask a thumbnail for, by id, with their `updatedAt`. */
const pending = new Map<string, string>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let lastRead = 0;

function isFresh(entry: CachedPreview | undefined): boolean {
  return Boolean(entry && entry.expiresAt > Date.now());
}

/**
 * Thumbnail URLs of the library, fetched in batches and shared by every
 * screen, so moving between folders never refetches what is on screen.
 */
export function useMediaPreviews() {
  const api = useMediaApi();

  async function flush(): Promise<void> {
    flushTimer = undefined;
    const versions = new Map([...pending].slice(0, MAX_BATCH));
    const ids = [...versions.keys()];
    ids.forEach((id) => pending.delete(id));
    if (ids.length === 0) return;
    const read = ++lastRead;
    try {
      const { previews } = await api.previews(ids);
      const expiresAt = Date.now() + PREVIEW_LIFETIME_MS;
      for (const [id, url] of Object.entries(previews)) {
        if ((cache.get(id)?.read ?? 0) > read) continue;
        const version = versions.get(id) ?? "";
        cache.set(id, { url, version, read, expiresAt });
      }
    } finally {
      if (pending.size > 0) schedule();
    }
  }

  function schedule(): void {
    flushTimer ??= setTimeout(
      () => void flush().catch(() => undefined),
      BATCH_DELAY_MS,
    );
  }

  function request(assets: PreviewedAsset[]): void {
    for (const asset of assets) {
      if (asset.typeGroup !== "image" && asset.typeGroup !== "vector") continue;
      const entry = cache.get(asset.id);
      if (isFresh(entry) && entry?.version === asset.updatedAt) continue;
      pending.set(asset.id, asset.updatedAt);
    }
    if (pending.size > 0) schedule();
  }

  function previewOf(assetId: string): string | undefined {
    const entry = cache.get(assetId);
    return isFresh(entry) ? entry?.url : undefined;
  }

  function forget(assetId: string): void {
    cache.delete(assetId);
  }

  return { request, previewOf, forget };
}
