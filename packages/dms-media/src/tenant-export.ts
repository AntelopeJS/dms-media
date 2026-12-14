import { Readable } from "node:stream";
import type { Table } from "@antelopejs/interface-database-decorators";
import {
  Hook,
  RegisterTenantDataExportContributor,
  UnregisterHook,
} from "@antelopejs/interface-dms/hooks";
import type { TenantExportArchive } from "@antelopejs/interface-dms/tenant-export";
import {
  ReadFile,
  type ReadFileResponse,
} from "@antelopejs/interface-file-storage";
import { MEDIA_ASSETS_TABLE_NAME, MEDIA_TABLES, type MediaAsset } from "./db";

const MEDIA_EXPORT_MODULE_ID = "dms-media";

const ROWS_PER_ENTRY = 1000;

interface ExportedFile {
  key: string;
  storage: string | undefined;
}

/** Yields the tenant's rows of `table` by `_id`, ROWS_PER_ENTRY at a time. */
async function* readRowPages<This extends typeof Table>(
  table: This,
  tenantId: string,
  signal: AbortSignal,
): AsyncGenerator<InstanceType<This>[]> {
  for (let start = 0; ; start += ROWS_PER_ENTRY) {
    signal.throwIfAborted();
    const rows = await table
      .table(tenantId)
      .orderBy("_id")
      .slice(start, start + ROWS_PER_ENTRY)
      .run();
    if (rows.length === 0) return;
    yield rows;
    if (rows.length < ROWS_PER_ENTRY) return;
  }
}

/** Writes the tenant's rows of `table` as `<name>/<part>.json` entries of at most ROWS_PER_ENTRY rows. */
async function exportTable(
  name: string,
  table: typeof Table,
  tenantId: string,
  archive: TenantExportArchive,
  signal: AbortSignal,
): Promise<void> {
  let part = 0;
  for await (const rows of readRowPages(table, tenantId, signal)) {
    part += 1;
    await archive.addStream(
      `${name}/${part}.json`,
      Readable.from([JSON.stringify(rows)]),
    );
  }
}

/** The files of `asset` a data export holds: its current file and its pre-edit original, none while it is being deleted. */
function assetExportFiles(asset: MediaAsset): ExportedFile[] {
  if (asset.isDeleting) return [];
  const { storage } = asset;
  const keys = [asset.storageKey];
  if (asset.originalKey) keys.push(asset.originalKey);
  return keys.map((key) => ({ key, storage }));
}

/** Streams the files of every asset into `files/<key>`, one at a time, and returns the keys the storage could not read. */
async function exportAssetFiles(
  tenantId: string,
  archive: TenantExportArchive,
  signal: AbortSignal,
): Promise<string[]> {
  const unreadable: string[] = [];
  for await (const assets of readRowPages(
    MEDIA_TABLES[MEDIA_ASSETS_TABLE_NAME],
    tenantId,
    signal,
  )) {
    for (const { key, storage } of assets.flatMap(assetExportFiles)) {
      let stored: ReadFileResponse;
      try {
        stored = await ReadFile(key, storage);
      } catch {
        unreadable.push(key);
        continue;
      }
      await archive.addStream(`files/${key}`, stored.body);
    }
  }
  return unreadable;
}

/** Adds every dms-media row of the tenant to its data export. */
async function exportMediaRows(
  tenantId: string,
  archive: TenantExportArchive,
  signal: AbortSignal,
): Promise<void> {
  for (const [name, table] of Object.entries(MEDIA_TABLES)) {
    await exportTable(name, table, tenantId, archive, signal);
  }
}

/** Adds the tenant's rows, then its asset files, to its data export; fails after the last file when some could not be read. */
async function exportMedia(
  tenantId: string,
  archive: TenantExportArchive,
  signal: AbortSignal,
): Promise<void> {
  await exportMediaRows(tenantId, archive, signal);
  const unreadable = await exportAssetFiles(tenantId, archive, signal);
  if (unreadable.length > 0) {
    throw new Error(
      `${unreadable.length} media file(s) could not be read from storage: ${unreadable.join(", ")}`,
    );
  }
}

export function startTenantExport(): void {
  stopTenantExport();
  RegisterTenantDataExportContributor(MEDIA_EXPORT_MODULE_ID, exportMedia);
}

export function stopTenantExport(): void {
  UnregisterHook(Hook.TENANT_DATA_EXPORT, exportMedia);
}
