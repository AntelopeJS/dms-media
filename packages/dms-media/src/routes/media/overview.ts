import { GetModel } from "@antelopejs/interface-database-decorators";
import { Get, Parameter } from "@antelopejs/interface-api";
import { assert } from "@antelopejs/interface-api-util";
import { HasPermission } from "@antelopejs/interface-dms/permissions";
import type { ActivityFeedItem } from "@antelopejs/interface-dms/base/activity-feed";
import type { KeyValueListItem } from "@antelopejs/interface-dms/base/key-value-list";
import type { StatGroupItem } from "@antelopejs/interface-dms/base/stat-group";
import { getMediaConfig } from "../../config";
import { type MediaEvent, MediaEventModel } from "../../db";
import { buildActivityItems, isActivityFilter } from "../../library/activity";
import {
  LIBRARY_SUBSETS,
  loadFolderCounts,
  loadMimetypeTotals,
  sumLibraryTotals,
  totalsByTypeGroup,
} from "../../library/asset-totals";
import { fileLink } from "../../library/links";
import { loadNewestAssets } from "../../library/listing";
import {
  buildAttentionItems,
  buildKpiItems,
  buildStorageMeter,
  type OverviewInput,
  recentUploadsSince,
} from "../../library/overview";
import { libraryVersion } from "../../library/realtime";
import { countTodayFailures } from "../../library/upload-history";
import { MEDIA_PAGE_PERMISSION } from "../../pages/files";
import { requireReadableAsset } from "./assets";
import { MediaApiController } from "./controller";
import { isFolderVisible, type MediaRequestContext } from "./context";
import { buildAssetDto } from "./dto";

const HTTP_FORBIDDEN = 403;
const EVENTS_SCANNED = 400;
/** A narrowed feed reads further back, so a rare kind still fills it. */
const FILTERED_EVENTS_SCANNED = 2000;
const DEFAULT_FEED_LENGTH = 12;
const MAX_FEED_LENGTH = 50;
const RECENT_FILES = 6;
/** The overview blocks read the library together: one read serves them all. */
const FIGURES_CACHE_TTL_MS = 5000;

interface CachedFigures {
  version: number;
  readAt: number;
  figures: Promise<OverviewInput>;
}

const figuresCache = new Map<string, CachedFigures>();

function isEventVisible(
  context: MediaRequestContext,
  event: MediaEvent,
): boolean {
  if (!event.folderId) return context.rootRights.has("read");
  return (
    context.access.readable.has(event.folderId) ||
    !context.foldersById.has(event.folderId)
  );
}

async function loadVisibleEvents(
  context: MediaRequestContext,
  scanned = EVENTS_SCANNED,
): Promise<MediaEvent[]> {
  const events = await GetModel(MediaEventModel, context.tenantId).listRecent(
    scanned,
  );
  return events.filter((event) => isEventVisible(context, event));
}

function clampFeedLength(raw: string | undefined): number {
  const parsed = Number(raw ?? DEFAULT_FEED_LENGTH);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_FEED_LENGTH;
  return Math.min(Math.floor(parsed), MAX_FEED_LENGTH);
}

function pruneFiguresCache(now: number): void {
  for (const [key, entry] of figuresCache) {
    if (now - entry.readAt >= FIGURES_CACHE_TTL_MS) figuresCache.delete(key);
  }
}

async function loadFigures(
  context: MediaRequestContext,
  now: Date,
): Promise<OverviewInput> {
  const folderIds = [...context.access.readable];
  const [counts, mimetypeRows] = await Promise.all([
    loadFolderCounts(
      context.assetModel,
      folderIds,
      LIBRARY_SUBSETS,
      recentUploadsSince(now),
    ),
    loadMimetypeTotals(context.assetModel, folderIds),
  ]);
  return {
    totals: sumLibraryTotals(counts, context.foldersById),
    byTypeGroup: totalsByTypeGroup(mimetypeRows),
    quotaBytes: getMediaConfig().storageQuotaBytes,
  };
}

function readableFigures(
  context: MediaRequestContext,
  now: Date,
): Promise<OverviewInput> {
  const key = `${context.tenantId}:${context.user._id}`;
  const readAt = now.getTime();
  pruneFiguresCache(readAt);
  const cached = figuresCache.get(key);
  if (
    cached &&
    cached.version === libraryVersion() &&
    readAt - cached.readAt < FIGURES_CACHE_TTL_MS
  )
    return cached.figures;
  const figures = loadFigures(context, now);
  figuresCache.set(key, { version: libraryVersion(), readAt, figures });
  figures.catch(() => figuresCache.delete(key));
  return figures;
}

/** A file's own history links nowhere it already is. */
function unlinkCurrentFile(
  items: ActivityFeedItem[],
  assetId: string,
): ActivityFeedItem[] {
  const self = fileLink(assetId);
  return items.map((item) =>
    item.to === self ? { ...item, to: undefined } : item,
  );
}

/**
 * The overview's figures and feed. They describe the whole library, so they
 * are the owner's: the overview page is module-only, and a member reaches
 * media through the fields of the project's pages.
 */
export class MediaOverviewController extends MediaApiController {
  private async ownerContext(): Promise<MediaRequestContext> {
    const context = await this.resolveContext();
    const isOwner = await HasPermission(
      context.permissions,
      MEDIA_PAGE_PERMISSION,
    );
    assert(isOwner, HTTP_FORBIDDEN, "$dms_media.refusals.overview_owner_only");
    return context;
  }

  @Get("/stats/kpis")
  async kpis(): Promise<{ items: StatGroupItem[] }> {
    const context = await this.ownerContext();
    return {
      items: buildKpiItems(await readableFigures(context, new Date())),
    };
  }

  @Get("/stats/storage")
  async storage() {
    const context = await this.ownerContext();
    return buildStorageMeter(await readableFigures(context, new Date()));
  }

  @Get("/stats/attention")
  async attention(): Promise<{ items: KeyValueListItem[] }> {
    const context = await this.ownerContext();
    const now = new Date();
    const figures = await readableFigures(context, now);
    return {
      items: buildAttentionItems({
        ...figures,
        failedUploads: await countTodayFailures(
          context.tenantId,
          context.access.readable,
          now,
        ),
      }),
    };
  }

  @Get("/stats/recent")
  async recent() {
    const context = await this.ownerContext();
    const assets = await loadNewestAssets(
      context.assetModel,
      [...context.access.readable],
      RECENT_FILES,
    );
    return {
      assets: assets.map((asset) => buildAssetDto(context, asset)),
    };
  }

  @Get("/activity")
  async activity() {
    const context = await this.ownerContext();
    const query = this.readQuery();
    const filter = isActivityFilter(query.type) ? query.type : undefined;
    const events = await loadVisibleEvents(
      context,
      filter ? FILTERED_EVENTS_SCANNED : EVENTS_SCANNED,
    );
    return {
      items: buildActivityItems(
        { events, foldersById: context.foldersById, filter },
        clampFeedLength(query.limit),
      ),
    };
  }

  @Get("/assets/:assetId/history")
  async history(@Parameter("assetId", "param") assetId: string) {
    const context = await this.resolveContext();
    await requireReadableAsset(context, assetId);
    const events = await GetModel(
      MediaEventModel,
      context.tenantId,
    ).listByAsset(assetId);
    const items = buildActivityItems({
      events: events.filter(
        (event) =>
          event.kind !== "asset.move" || isEventVisible(context, event),
      ),
      foldersById: new Map(
        [...context.foldersById].filter(([, folder]) =>
          isFolderVisible(context, folder),
        ),
      ),
      foldsBulkActions: false,
    });
    return { items: unlinkCurrentFile(items, assetId) };
  }
}
