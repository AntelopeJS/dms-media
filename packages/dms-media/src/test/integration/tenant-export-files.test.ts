import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { buildTenantExportArchive } from "@antelopejs/interface-dms/base/tenant-export-archive";
import { DeleteFile } from "@antelopejs/interface-file-storage";
import { assert, expect } from "chai";
import { z } from "zod";
import { MediaAssetModel, MediaEventModel } from "../../db";
import { uploadStorageBytes } from "../../derivatives";
import { newTenant } from "../helpers/automation";
import { readZip, type ZipEntry } from "../helpers/zip";

const FILES_PREFIX = "modules/dms-media/files/";
const ASSETS_ROWS = "modules/dms-media/media_assets/1.json";
const EVENTS_PREFIX = "modules/dms-media/media_events/";

const rowsSchema = z.array(z.object({ _id: z.string() }));

const manifestSchema = z.object({
  partial: z.boolean(),
  modules: z.array(
    z.object({
      moduleId: z.string(),
      failed: z.boolean(),
      error: z.string().optional(),
    }),
  ),
});

type Manifest = z.infer<typeof manifestSchema>;
type ManifestModule = Manifest["modules"][number];

interface Exported {
  entries: ZipEntry[];
  manifest: Manifest;
  media: ManifestModule;
}

let workDir: string;

function store(bytes: string): Promise<string> {
  return uploadStorageBytes(
    Buffer.from(bytes),
    "file.txt",
    "text/plain",
    randomUUID(),
    undefined,
  );
}

async function insertAsset(
  tenantId: string,
  fields: {
    storageKey: string;
    originalKey?: string;
    json_derivatives?: string;
    isDeleting?: boolean;
  },
): Promise<string> {
  const _id = randomUUID();
  await GetModel(MediaAssetModel, tenantId).insert({
    _id,
    folderId: "folder",
    name: "asset",
    mimetype: "text/plain",
    size: 1,
    createdBy: "test",
    visibility: "private",
    mediaRevision: randomUUID(),
    json_retiredFiles: "[]",
    ...fields,
  });
  return _id;
}

async function exportTenant(tenantId: string): Promise<Exported> {
  const localPath = join(workDir, `${randomUUID()}.zip`);
  await buildTenantExportArchive({
    tenantId,
    localPath,
    signal: new AbortController().signal,
  });
  const entries = readZip(await readFile(localPath));
  const manifestEntry = entries.find((entry) => entry.name === "manifest.json");
  assert.isDefined(manifestEntry, "manifest.json");
  const manifest = manifestSchema.parse(
    JSON.parse(String(manifestEntry.bytes)),
  );
  const media = manifest.modules.find(
    (module) => module.moduleId === "dms-media",
  );
  assert.isDefined(media, "dms-media manifest report");
  return { entries, manifest, media };
}

function entryText(entries: ZipEntry[], name: string): string | undefined {
  return entries.find((entry) => entry.name === name)?.bytes.toString();
}

describe("[integration] tenant data export of asset files", () => {
  before(async () => {
    workDir = await mkdtemp(join(tmpdir(), "dms-media-export-"));
  });

  after(async () => {
    await rm(workDir, { recursive: true, force: true });
  });

  it("holds the current file and the original, and leaves out image sizes and unconfirmed uploads", async () => {
    const tenantId = await newTenant();
    const storageKey = await store("current bytes");
    const originalKey = await store("original bytes");
    const derivativeKey = await store("size bytes");
    const unconfirmedKey = await store("never confirmed");
    await insertAsset(tenantId, {
      storageKey,
      originalKey,
      json_derivatives: JSON.stringify({ thumb: derivativeKey }),
    });

    const { entries, manifest, media } = await exportTenant(tenantId);

    expect(entryText(entries, `${FILES_PREFIX}${storageKey}`)).to.equal(
      "current bytes",
    );
    expect(entryText(entries, `${FILES_PREFIX}${originalKey}`)).to.equal(
      "original bytes",
    );
    const names = entries.map((entry) => entry.name);
    expect(names).to.not.include(`${FILES_PREFIX}${derivativeKey}`);
    expect(names).to.not.include(`${FILES_PREFIX}${unconfirmedKey}`);
    expect(manifest.partial).to.equal(false);
    expect(media.failed).to.equal(false);
  });

  it("keeps the other files and the rows when one stored file is gone, and names the missing key", async () => {
    const tenantId = await newTenant();
    const missingKey = await store("lost");
    const keptKey = await store("kept");
    await insertAsset(tenantId, { storageKey: missingKey });
    await insertAsset(tenantId, { storageKey: keptKey });
    await DeleteFile(missingKey);

    const { entries, manifest, media } = await exportTenant(tenantId);

    expect(entryText(entries, `${FILES_PREFIX}${keptKey}`)).to.equal("kept");
    expect(entryText(entries, ASSETS_ROWS)).to.include(missingKey);
    expect(manifest.partial).to.equal(true);
    expect(media.failed).to.equal(true);
    expect(media.error).to.include(missingKey);
  });

  it("holds each row once when a table spans several entries", async () => {
    const tenantId = await newTenant();
    const inserted = Array.from({ length: 2500 }, () => randomUUID());
    await GetModel(MediaEventModel, tenantId).insert(
      inserted.map((_id) => ({
        _id,
        kind: "asset.upload" as const,
        actorId: "test",
        actorName: "Test",
        targetName: "asset",
      })),
    );

    const { entries } = await exportTenant(tenantId);

    const exported = entries
      .filter((entry) => entry.name.startsWith(EVENTS_PREFIX))
      .flatMap((entry) => rowsSchema.parse(JSON.parse(String(entry.bytes))))
      .map((row) => row._id);
    expect(exported.toSorted()).to.deep.equal(inserted.toSorted());
  });

  it("skips the files of an asset being deleted without making the export partial", async () => {
    const tenantId = await newTenant();
    const deletingKey = await store("going away");
    await insertAsset(tenantId, { storageKey: deletingKey, isDeleting: true });
    await DeleteFile(deletingKey);

    const { entries, manifest, media } = await exportTenant(tenantId);

    expect(entries.map((entry) => entry.name)).to.not.include(
      `${FILES_PREFIX}${deletingKey}`,
    );
    expect(entryText(entries, ASSETS_ROWS)).to.include(deletingKey);
    expect(manifest.partial).to.equal(false);
    expect(media.failed).to.equal(false);
  });
});
