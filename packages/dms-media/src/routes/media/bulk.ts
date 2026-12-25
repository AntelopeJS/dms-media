import type { ServerResponse } from "node:http";
import { finished, Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { crc32 } from "node:zlib";
import {
  HTTPResult,
  IsHTTPResult,
  JSONBody,
  Parameter,
  Post,
  type RequestContext,
} from "@antelopejs/interface-api";
import { assert } from "@antelopejs/interface-api-util";
import { Logging } from "@antelopejs/interface-core/logging";
import { ReadFile } from "@antelopejs/interface-file-storage";
import type { MediaAsset, MediaFolder } from "../../db";
import { downloadStorageBytes } from "../../derivatives";
import {
  portableName,
  uniqueEntryName,
  zipArchive,
  type ZipSource,
} from "../../library/zip";
import {
  bulkIdsSchema,
  bulkMoveSchema,
  bulkVisibilitySchema,
} from "../../validation/library.schema";
import { rejectInvalid } from "../../validation/media.schema";
import {
  moveAsset,
  removeAsset,
  setAssetVisibility,
} from "../../services/files";
import { requireReadableAsset } from "./assets";
import { MediaApiController } from "./controller";
import {
  getDescendantFolders,
  type MediaRequestContext,
  requireFolderRight,
} from "./context";
import { isString } from "../../guards";

const HTTP_OK = 200;
const HTTP_INTERNAL_ERROR = 500;
const HTTP_PAYLOAD_TOO_LARGE = 413;
const MAX_ZIP_FILES = 200;
const MAX_ZIP_BYTES = 1024 * 1024 * 1024;
/** The largest file a waiting download keeps in memory. */
const MAX_ZIP_BUFFERED_BYTES = 4 * 1024 * 1024;
const ZIP_CONTENT_TYPE = "application/zip";
const ZIP_FILENAME = "media.zip";
const ZIP_DIRECTORY_SEPARATOR = "/";
const NON_ASCII_OR_QUOTE = /[^\x20-\x7e]|"/g;

interface ZipEntry {
  asset: MediaAsset;
  directory: string;
}

type AssetOperation = (
  context: MediaRequestContext,
  asset: MediaAsset,
) => Promise<void>;

export interface BulkRefusal {
  id: string;
  status: number;
  message: string;
}

export interface BulkOutcome {
  done: string[];
  refused: BulkRefusal[];
}

/** Runs one operation per asset in order, keeping going past the ones refused. */
async function applyToEach(
  context: MediaRequestContext,
  ids: string[],
  operation: AssetOperation,
): Promise<BulkOutcome> {
  const outcome: BulkOutcome = { done: [], refused: [] };
  for (const id of new Set(ids)) {
    try {
      const asset = await requireReadableAsset(context, id);
      await operation(context, asset);
      outcome.done.push(id);
    } catch (error) {
      if (IsHTTPResult(error)) {
        const body: unknown = error.getBody();
        const message = isString(body) ? body : JSON.stringify(body);
        outcome.refused.push({
          id,
          status: error.getStatus(),
          message: message ?? "",
        });
      } else {
        outcome.refused.push({
          id,
          status: HTTP_INTERNAL_ERROR,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
  return outcome;
}

function assertZipFileCount(count: number): void {
  if (count <= MAX_ZIP_FILES) return;
  throw new HTTPResult(HTTP_PAYLOAD_TOO_LARGE, {
    message: "$dms_media.refusals.zip_too_many_files",
    params: { count: MAX_ZIP_FILES },
  });
}

function assertZipLimits(assets: MediaAsset[]): void {
  assertZipFileCount(assets.length);
  const size = assets.reduce((total, asset) => total + asset.size, 0);
  assert(
    size <= MAX_ZIP_BYTES,
    HTTP_PAYLOAD_TOO_LARGE,
    "$dms_media.refusals.zip_too_large",
  );
}

async function loadZipAssets(
  context: MediaRequestContext,
  ids: string[],
): Promise<ZipEntry[]> {
  const unique = [...new Set(ids)];
  assertZipFileCount(unique.length);
  const assets = await Promise.all(
    unique.map((id) => requireReadableAsset(context, id)),
  );
  assertZipLimits(assets);
  return assets.map((asset) => ({ asset, directory: "" }));
}

/** Each folder's path inside the zip, relative to the zipped folder. */
function zipDirectories(
  root: MediaFolder,
  descendants: MediaFolder[],
): Map<string, string> {
  const directories = new Map<string, string>([[root._id, ""]]);
  for (const folder of descendants) {
    const parent = directories.get(folder.parentId ?? "") ?? "";
    directories.set(
      folder._id,
      `${parent}${portableName(folder.name)}${ZIP_DIRECTORY_SEPARATOR}`,
    );
  }
  return directories;
}

async function loadFolderZipEntries(
  context: MediaRequestContext,
  folderId: string,
): Promise<ZipEntry[]> {
  const root = requireFolderRight(context, folderId, "read");
  const descendants = getDescendantFolders(context, folderId).filter((folder) =>
    context.access.readable.has(folder._id),
  );
  const directories = zipDirectories(root, descendants);
  const assets = (
    await context.assetModel.getBy("folderId", ...directories.keys())
  ).filter((asset) => !asset.isDeleting);
  assertZipLimits(assets);
  return assets.map((asset) => ({
    asset,
    directory: directories.get(asset.folderId) ?? "",
  }));
}

/**
 * Checksums a file before its bytes are sent. A small file stays in memory; a
 * larger one is read again, so a slow download never holds a whole file.
 */
async function zipContent(
  asset: MediaAsset,
): Promise<Pick<ZipSource, "size" | "crc" | "open">> {
  const { storageKey, storage } = asset;
  if (asset.size <= MAX_ZIP_BUFFERED_BYTES) {
    const bytes = await downloadStorageBytes(storageKey, storage);
    return {
      size: bytes.length,
      crc: crc32(bytes),
      open: () => Promise.resolve([bytes]),
    };
  }
  const read = async (): Promise<AsyncIterable<Buffer>> =>
    (await ReadFile(storageKey, storage)).body;
  let size = 0;
  let crc = 0;
  for await (const chunk of await read()) {
    size += chunk.length;
    crc = crc32(chunk, crc);
  }
  return { size, crc, open: read };
}

async function* zipSources(entries: ZipEntry[]): AsyncGenerator<ZipSource> {
  const taken = new Set<string>();
  for (const { asset, directory } of entries) {
    yield {
      name: uniqueEntryName(asset.name, taken, directory),
      modifiedAt: asset.updatedAt,
      ...(await zipContent(asset)),
    };
  }
}

/** Sends the archive as fast as the client reads it, and stops when the client leaves. */
async function streamZip(
  entries: ZipEntry[],
  result: HTTPResult,
  response: ServerResponse,
): Promise<void> {
  const archive = Readable.from(zipArchive(zipSources(entries)));
  finished(response, () => archive.destroy());
  try {
    await pipeline(archive, result.getWriteStream(ZIP_CONTENT_TYPE, HTTP_OK));
  } catch (error) {
    if (response.destroyed) return;
    response.destroy();
    throw error;
  }
}

/** An attachment header: an ASCII name for old clients, the exact one in UTF-8. */
function attachmentHeader(filename: string): string {
  const ascii = filename.replace(NON_ASCII_OR_QUOTE, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

function zipResponse(
  ctx: RequestContext,
  entries: ZipEntry[],
  filename: string,
): HTTPResult {
  const result = new HTTPResult(HTTP_OK);
  result.addHeader("Content-Disposition", attachmentHeader(filename));
  streamZip(entries, result, ctx.rawResponse).catch((error: unknown) =>
    Logging.Error("Failed to stream a media zip", error),
  );
  return result;
}

export class MediaBulkController extends MediaApiController {
  @Post("/assets/bulk/move")
  async bulkMove(@JSONBody() body: unknown) {
    const { ids, folderId } = rejectInvalid(() => bulkMoveSchema.parse(body));
    const context = await this.resolveContext();
    return applyToEach(context, ids, (ctx, asset) =>
      moveAsset(ctx, asset, folderId),
    );
  }

  @Post("/assets/bulk/visibility")
  async bulkVisibility(@JSONBody() body: unknown) {
    const { ids, visibility } = rejectInvalid(() =>
      bulkVisibilitySchema.parse(body),
    );
    const context = await this.resolveContext();
    return applyToEach(context, ids, (ctx, asset) =>
      setAssetVisibility(ctx, asset, visibility),
    );
  }

  @Post("/assets/bulk/delete")
  async bulkDelete(@JSONBody() body: unknown) {
    const { ids } = rejectInvalid(() => bulkIdsSchema.parse(body));
    const context = await this.resolveContext();
    return applyToEach(context, ids, removeAsset);
  }

  @Post("/assets/zip")
  async zip(@JSONBody() body: unknown) {
    const { ids } = rejectInvalid(() => bulkIdsSchema.parse(body));
    const context = await this.resolveContext();
    return zipResponse(
      this.ctx,
      await loadZipAssets(context, ids),
      ZIP_FILENAME,
    );
  }

  @Post("/folders/:folderId/zip")
  async zipFolder(@Parameter("folderId", "param") folderId: string) {
    const context = await this.resolveContext();
    const entries = await loadFolderZipEntries(context, folderId);
    const folder = requireFolderRight(context, folderId, "read");
    return zipResponse(this.ctx, entries, `${portableName(folder.name)}.zip`);
  }
}
