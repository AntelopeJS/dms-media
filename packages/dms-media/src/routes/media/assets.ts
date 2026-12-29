import { MediaApiController } from "./controller";

export { requireReadableAsset } from "../../services/files";
import {
  moveAsset,
  removeAsset,
  requireReadableAsset,
  setAssetVisibility,
  updateAssetDetails,
} from "../../services/files";
import {
  Delete,
  Get,
  JSONBody,
  MultiParameter,
  Parameter,
  Post,
  type QueryValue,
} from "@antelopejs/interface-api";
import { Logging } from "@antelopejs/interface-core/logging";
import { getMediaConfig } from "../../config";
import { type MediaAsset, MediaAssetModel } from "../../db";
import { resolveDerivative, UnreadableImageError } from "../../derivatives";
import { loadAssetsById } from "../../library/listing";
import { type MediaPresetConfig, SVG_MIMETYPE } from "../../presets";
import { signedReadUrl } from "../../read-urls";
import { createFileReadUrl } from "../../services/reads";
import {
  assetVisibilitySchema,
  moveAssetSchema,
  rejectInvalid,
  previewIdsSchema,
  updateAssetSchema,
} from "../../validation/media.schema";
import { PREVIEW_URL_TTL_SECONDS } from "./constants";
import { type MediaRequestContext, requireFolderRight } from "./context";
import { isActiveContent } from "./delivery-headers";
import { buildAssetDto, buildDeliveryPath } from "./dto";

const MAX_SEARCH_RESULTS = 100;
const MAX_LISTING_RESULTS = 1000;
const THUMB_PRESET_ID = "thumb";
const UNCROPPED_PRESET_ID = "preview";
const DASHBOARD_KEEPS_PREVIEW_URL_SECONDS = 11 * 60 * 60;
const PREVIEW_URL_REUSE_SECONDS =
  (PREVIEW_URL_TTL_SECONDS - DASHBOARD_KEEPS_PREVIEW_URL_SECONDS) / 2;

/** The text of a query value: `?name` and `?name=` give `true`, which reads as empty, like an absent value. */
function queryText(value: QueryValue): string {
  return value === true ? "" : (value ?? "");
}

/** The presets library thumbnails are rendered with: the square crop, and an uncropped size when configured. */
interface PreviewPresets {
  thumb: MediaPresetConfig;
  uncropped?: MediaPresetConfig;
}

/**
 * Vectors are mostly logos and icons, often far wider than tall: the square
 * crop of `thumb` cuts their ends off, so they get the uncropped `preview`
 * size, which the explorer fits inside the tile.
 */
function previewPresetOf(
  asset: MediaAsset,
  presets: PreviewPresets,
): MediaPresetConfig {
  if (
    asset.mimetype === SVG_MIMETYPE &&
    presets.uncropped &&
    presets.uncropped.fit !== "cover"
  )
    return presets.uncropped;
  return presets.thumb;
}

async function buildPreviewEntry(
  context: MediaRequestContext,
  asset: MediaAsset,
  presets: PreviewPresets,
): Promise<[string, string] | null> {
  if (!context.access.readable.has(asset.folderId)) return null;
  if (!asset.mimetype.startsWith("image/")) return null;
  const preset = previewPresetOf(asset, presets);
  try {
    const derivativeKey = await resolveDerivative(
      context.assetModel,
      asset,
      preset,
    );
    const url = await signedReadUrl(
      derivativeKey,
      asset.storage,
      PREVIEW_URL_TTL_SECONDS,
      PREVIEW_URL_REUSE_SECONDS,
    );
    return [asset._id, url];
  } catch (error) {
    if (!(error instanceof UnreadableImageError)) {
      Logging.Error(
        `Media preview '${preset.id}' of ${asset._id} failed:`,
        error,
      );
    }
    return null;
  }
}

function matchesSearch(asset: MediaAsset, term: string, mime: string): boolean {
  if (asset.isDeleting) return false;
  const matchesTerm =
    term.length === 0 || asset.name.toLowerCase().includes(term);
  const matchesMime = mime.length === 0 || asset.mimetype.startsWith(mime);
  return matchesTerm && matchesMime;
}

export class MediaAssetsController extends MediaApiController {
  @Get("/assets")
  async listAll() {
    const context = await this.resolveContext();
    const readableFolders = [...context.access.readable];
    if (readableFolders.length === 0) return { assets: [], truncated: false };
    const candidates = await context.assetModel.listByFolders(
      readableFolders,
      MAX_LISTING_RESULTS + 1,
    );
    const truncated = candidates.length > MAX_LISTING_RESULTS;
    const assets = candidates
      .slice(0, MAX_LISTING_RESULTS)
      .map((asset) => buildAssetDto(context, asset));
    return { assets, truncated };
  }

  @Get("/previews")
  async previews(@MultiParameter("ids", "query") queryIds: string[]) {
    const { ids } = rejectInvalid(() =>
      previewIdsSchema.parse({ ids: queryIds }),
    );
    const context = await this.resolveContext();
    const { presets } = getMediaConfig();
    const thumb = presets.get(THUMB_PRESET_ID);
    if (!thumb) return { previews: {} };
    const previewPresets = {
      thumb,
      uncropped: presets.get(UNCROPPED_PRESET_ID),
    };
    const assets = await loadAssetsById(context.assetModel, ids);
    const entries = await Promise.all(
      assets.map((asset) => buildPreviewEntry(context, asset, previewPresets)),
    );
    const previews = Object.fromEntries(
      entries.filter((entry): entry is [string, string] => entry !== null),
    );
    return { previews };
  }

  @Get("/assets/search")
  async search(
    @Parameter("q", "query") q: QueryValue,
    @Parameter("mime", "query") mime: QueryValue,
    @Parameter("folderId", "query") folderIdQuery: QueryValue,
  ) {
    const context = await this.resolveContext();
    const folderId = queryText(folderIdQuery);
    const searchedFolders = folderId
      ? [requireFolderRight(context, folderId, "read")._id]
      : [...context.access.readable];
    if (searchedFolders.length === 0) return { assets: [] };
    const candidates = context.assetModel.table.getAll(
      searchedFolders.length === 1 ? searchedFolders[0] : searchedFolders,
      "folderId",
    );
    const term = queryText(q).trim().toLowerCase();
    const mimePrefix = queryText(mime).trim().toLowerCase();
    const assets: ReturnType<typeof buildAssetDto>[] = [];
    for await (const row of candidates) {
      const asset = MediaAssetModel.fromDatabase(row);
      if (!asset || !matchesSearch(asset, term, mimePrefix)) continue;
      assets.push(buildAssetDto(context, asset));
      if (assets.length === MAX_SEARCH_RESULTS) break;
    }
    return { assets };
  }

  @Get("/assets/:assetId")
  async getAsset(@Parameter("assetId", "param") assetId: string) {
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    return { asset: buildAssetDto(context, asset) };
  }

  /**
   * A URL the browser opens the file with: a signed storage one, or the
   * file's `/media` link for active content, which only the delivery sandboxes.
   */
  @Get("/assets/:assetId/read-url")
  async readUrl(
    @Parameter("assetId", "param") assetId: string,
    @Parameter("preset", "query") preset: QueryValue,
  ) {
    const presetId = queryText(preset) || undefined;
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    if (!presetId && isActiveContent(asset.mimetype))
      return { url: buildDeliveryPath(asset) };
    return createFileReadUrl(
      context,
      asset,
      presetId,
      getMediaConfig().privateLinkSeconds,
    );
  }

  @Post("/assets/:assetId/update")
  async updateAsset(
    @Parameter("assetId", "param") assetId: string,
    @JSONBody() body: unknown,
  ) {
    const changes = rejectInvalid(() => updateAssetSchema.parse(body));
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    await updateAssetDetails(context, asset, changes);
    return { ok: true };
  }

  @Post("/assets/:assetId/move")
  async moveAsset(
    @Parameter("assetId", "param") assetId: string,
    @JSONBody() body: unknown,
  ) {
    const { folderId } = rejectInvalid(() => moveAssetSchema.parse(body));
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    await moveAsset(context, asset, folderId);
    return { ok: true };
  }

  @Post("/assets/:assetId/visibility")
  async setVisibility(
    @Parameter("assetId", "param") assetId: string,
    @JSONBody() body: unknown,
  ) {
    const { visibility } = rejectInvalid(() =>
      assetVisibilitySchema.parse(body),
    );
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    await setAssetVisibility(context, asset, visibility);
    return { ok: true };
  }

  @Delete("/assets/:assetId")
  async deleteAsset(@Parameter("assetId", "param") assetId: string) {
    const context = await this.resolveContext();
    const asset = await requireReadableAsset(context, assetId);
    await removeAsset(context, asset);
    return { ok: true };
  }
}
