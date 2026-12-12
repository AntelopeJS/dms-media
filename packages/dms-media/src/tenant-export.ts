import { Readable } from "node:stream";
import type { Table } from "@antelopejs/interface-database-decorators";
import {
  Hook,
  RegisterTenantDataExportContributor,
  UnregisterHook,
} from "@antelopejs/interface-dms/hooks";
import type { TenantExportArchive } from "@antelopejs/interface-dms/tenant-export";
import { MEDIA_TABLES } from "./db";

const MEDIA_EXPORT_MODULE_ID = "dms-media";

const ROWS_PER_ENTRY = 1000;

/** Writes the tenant's rows of `table` as `<name>/<part>.json` entries of at most ROWS_PER_ENTRY rows. */
async function exportTable(
  name: string,
  table: typeof Table,
  tenantId: string,
  archive: TenantExportArchive,
  signal: AbortSignal,
): Promise<void> {
  for (let part = 1; ; part += 1) {
    signal.throwIfAborted();
    const start = (part - 1) * ROWS_PER_ENTRY;
    const rows = await table
      .table(tenantId)
      .orderBy("_id")
      .slice(start, start + ROWS_PER_ENTRY)
      .run();
    if (rows.length === 0) return;
    await archive.addStream(
      `${name}/${part}.json`,
      Readable.from([JSON.stringify(rows)]),
    );
    if (rows.length < ROWS_PER_ENTRY) return;
  }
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

export function startTenantExport(): void {
  stopTenantExport();
  RegisterTenantDataExportContributor(MEDIA_EXPORT_MODULE_ID, exportMediaRows);
}

export function stopTenantExport(): void {
  UnregisterHook(Hook.TENANT_DATA_EXPORT, exportMediaRows);
}
