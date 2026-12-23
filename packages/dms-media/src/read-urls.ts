import { CreateReadUrl } from "@antelopejs/interface-file-storage";

const MS_PER_SECOND = 1000;
const DEFAULT_TTL_SECONDS = 60 * 60;
const REUSE_FRACTION = 2;
const MAX_CACHED_URLS = 5000;

interface CachedReadUrl {
  url: string;
  reusableUntil: number;
}

const cachedUrls = new Map<string, CachedReadUrl>();

function pruneCachedUrls(now: number): void {
  for (const [key, entry] of cachedUrls) {
    if (entry.reusableUntil <= now || cachedUrls.size > MAX_CACHED_URLS) {
      cachedUrls.delete(key);
    }
  }
}

/**
 * Signed URL of a stored file, handed out again for `reuseSeconds`, half its
 * lifetime by default: every URL given away stays valid for at least the rest,
 * and repeated reads neither mint (and persist) a storage token each time nor
 * change address.
 */
export async function signedReadUrl(
  storageKey: string,
  storage: string | undefined,
  ttlSeconds = DEFAULT_TTL_SECONDS,
  reuseSeconds = ttlSeconds / REUSE_FRACTION,
): Promise<string> {
  const cacheKey = `${storage ?? ""}:${ttlSeconds}:${reuseSeconds}:${storageKey}`;
  const now = Date.now();
  const cached = cachedUrls.get(cacheKey);
  if (cached && cached.reusableUntil > now) return cached.url;
  const readUrl = await CreateReadUrl(storageKey, ttlSeconds, storage);
  pruneCachedUrls(now);
  cachedUrls.set(cacheKey, {
    url: readUrl.url,
    reusableUntil: now + reuseSeconds * MS_PER_SECOND,
  });
  return readUrl.url;
}
