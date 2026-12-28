import { GetModel } from "@antelopejs/interface-database-decorators";
import { type MediaEvent, MediaEventModel } from "../db";
import { countFailedUploads, FAILURE_WINDOW_MS } from "./batches";
import { BATCH_REPORT_KIND, listEventsSince } from "./events";

/** The newest events the upload history reads, besides every one of the last 24 h. */
const HISTORY_EVENTS_SCANNED = 1000;

function startOfFailureWindow(now: Date): Date {
  return new Date(now.getTime() - FAILURE_WINDOW_MS);
}

/** Only the events of folders that still exist and the reader can open. */
function inReadableFolders(
  events: MediaEvent[],
  readableFolderIds: ReadonlySet<string>,
): MediaEvent[] {
  return events.filter(
    (event) => event.folderId && readableFolderIds.has(event.folderId),
  );
}

/**
 * Files still failed in the last 24 h, as the upload history flags them. A
 * deleted folder takes its failures out of the count.
 */
export async function countTodayFailures(
  tenantId: string,
  readableFolderIds: ReadonlySet<string>,
  now: Date,
): Promise<number> {
  const reports = await listEventsSince(
    tenantId,
    startOfFailureWindow(now),
    BATCH_REPORT_KIND,
  );
  return countFailedUploads(inReadableFolders(reports, readableFolderIds), now);
}

/**
 * The events the upload history reads: the newest ones and all of the last
 * 24 h, in folders that still exist and the reader can open.
 */
export async function loadUploadHistoryEvents(
  tenantId: string,
  readableFolderIds: ReadonlySet<string>,
  now: Date,
): Promise<MediaEvent[]> {
  const [recent, today] = await Promise.all([
    GetModel(MediaEventModel, tenantId).listRecent(HISTORY_EVENTS_SCANNED),
    listEventsSince(tenantId, startOfFailureWindow(now)),
  ]);
  const byId = new Map(
    [...recent, ...today].map((event) => [event._id, event]),
  );
  return inReadableFolders([...byId.values()], readableFolderIds).sort(
    (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
  );
}
