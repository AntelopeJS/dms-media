import { AsyncResource } from "node:async_hooks";
import { Logging } from "@antelopejs/interface-core/logging";
import { PublishMessage } from "@antelopejs/interface-dms";
import { MEDIA_LIBRARY_TOPIC } from "../constants";

/** Writes landing this close together (a bulk move, a batch) are announced once. */
const COALESCE_WINDOW_MS = 250;
/** Each uploaded file is announced, at most once per window during a batch. */
export const UPLOAD_ANNOUNCE_WINDOW_MS = 2000;
const LIBRARY_CHANGED = "changed";

/** Captured at load, outside any caller: the timer runs in this context, not in the writer's. */
const rootContext = new AsyncResource("dms-media-library-announce");

/** A tenant's changes waiting to be announced together. */
interface PendingAnnouncement {
  timer: ReturnType<typeof setTimeout>;
  dueAt: number;
  changes: number;
}

const pendingByTenant = new Map<string, PendingAnnouncement>();
let version = 0;

/**
 * Publishes a tenant's waiting changes as one message whose `payload.count`
 * says how many it stands for: a paused page counts that many missed changes,
 * not one per announcement.
 */
async function publishNow(tenantId: string): Promise<void> {
  const count = pendingByTenant.get(tenantId)?.changes;
  pendingByTenant.delete(tenantId);
  try {
    await PublishMessage(MEDIA_LIBRARY_TOPIC, LIBRARY_CHANGED, {
      tenantId,
      payload: { count },
    });
  } catch (error) {
    Logging.Error("Failed to publish a media library change", error);
  }
}

/**
 * Tells the tenant's pages showing the library that it changed, so their
 * blocks read their routes again. The message carries only how many changes
 * it stands for: each block re-reads what its reader may see. An announcement
 * already due sooner absorbs this one.
 */
export function announceLibraryChange(
  tenantId: string,
  delayMs = COALESCE_WINDOW_MS,
): void {
  version += 1;
  const waiting = pendingByTenant.get(tenantId);
  const changes = (waiting?.changes ?? 0) + 1;
  const dueAt = Date.now() + delayMs;
  if (waiting && waiting.dueAt <= dueAt) {
    waiting.changes = changes;
    return;
  }
  clearTimeout(waiting?.timer);
  const timer = rootContext.runInAsyncScope(() =>
    setTimeout(() => void publishNow(tenantId), delayMs),
  );
  timer.unref?.();
  pendingByTenant.set(tenantId, { timer, dueAt, changes });
}

/** Grows on each change, so a value computed from the library can tell it is stale. */
export function libraryVersion(): number {
  return version;
}

/** Drops the announcements still waiting, when the module stops. */
export function cancelLibraryChange(): void {
  for (const { timer } of pendingByTenant.values()) clearTimeout(timer);
  pendingByTenant.clear();
}
