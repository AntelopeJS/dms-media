import type { AxiosInstance } from "axios";
import { expect } from "chai";
import sharp from "sharp";
import { z } from "zod";
import { configureMediaModule, type DmsMediaConfig } from "../../config";
import { uploadAsset, uploadAssetInBatch } from "../helpers/assets";
import { readBody } from "../helpers/bodies";
import { snapshotConfig } from "../helpers/config";
import { authorizedClient } from "../helpers/http";
import { createFolder } from "../helpers/media-api";
import { ensureOwnerSession } from "../helpers/owner";
import { confirm, stage } from "../helpers/uploads";

const HTTP_OK = 200;
const DEFAULT_TYPES = [
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "application/pdf",
  "application/msword",
  "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.oasis.opendocument.text",
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.oasis.opendocument.presentation",
  "audio/wav",
  "video/quicktime",
  "application/rtf",
  "text/plain",
  "text/markdown",
  "text/csv",
];

const batchesBody = z.object({
  results: z.array(
    z.object({
      _id: z.string(),
      folder: z.string(),
      folderId: z.string(),
      files: z.number(),
      failed: z.number(),
      size: z.number(),
      result: z.string(),
      resultDetail: z.unknown(),
      attention: z.string(),
      finishedAt: z.string(),
    }),
  ),
});

let client: AxiosInstance;
let folderId: string;
let initialConfig: DmsMediaConfig;

function describeTypes(): void {
  describe("accepted types", () => {
    it("allowed-mimetypes-match-a-prefix-and-confirm-checks-again: every default type is stored through confirm and image/* stores a WebP", async () => {
      for (const [index, mimetype] of DEFAULT_TYPES.entries()) {
        const filename = `default-${index}.bin`;
        const staged = await stage(client, folderId, {
          filename,
          mimetype,
          body: Buffer.from(`file ${index}`),
        });
        const stored = await confirm(
          client,
          folderId,
          staged.resourceKey,
          filename,
        );
        expect(stored.status, mimetype).to.equal(HTTP_OK);
      }
      configureMediaModule({ ...initialConfig, allowedMimetypes: ["image/*"] });
      const webp = await uploadAsset(
        client,
        folderId,
        "a.webp",
        "image/webp",
        await sharp({
          create: { width: 4, height: 4, channels: 3, background: "#808080" },
        })
          .webp()
          .toBuffer(),
      );
      expect(webp.id).to.not.equal("");
    });
  });
}

function describeBatches(): void {
  describe("recorded batches", () => {
    it("batches-are-recorded-and-listed: a listed batch with a failure keeps its folder, counts, size, refused file, finish time and a flag for attention", async () => {
      const folderName = "Uploads journeys batches";
      const folder = await createFolder(client, folderName);
      try {
        const batchId = "uploads-journeys-batch";
        await uploadAssetInBatch(client, folder, {
          filename: "one.txt",
          mimetype: "text/plain",
          body: Buffer.from("1"),
          batchId,
        });
        const report = await client.post("/api/media/upload/batches", {
          batchId,
          folderId: folder,
          total: 2,
          uploaded: 1,
          failed: 1,
          size: 1,
          failures: [{ name: "two.html", reason: "type_not_allowed" }],
        });
        expect(report.status).to.equal(HTTP_OK);
        const batches = await client.get("/api/media/upload/batches");
        const row = readBody(batches, batchesBody).results.find(
          (entry) => entry._id === batchId,
        );
        expect(row, "the recorded batch").to.not.equal(undefined);
        expect([row?.folder, row?.folderId]).to.deep.equal([
          folderName,
          folder,
        ]);
        expect([row?.files, row?.failed, row?.size]).to.deep.equal([1, 1, 1]);
        expect(row?.result).to.equal("partial");
        expect(JSON.stringify(row?.resultDetail)).to.contain("two.html");
        expect(row?.attention).to.equal("yes");
        expect(row?.finishedAt).to.not.equal("");
      } finally {
        await client.delete(`/api/media/folders/${folder}`);
      }
    });
  });
}

describe("[integration] uploads journeys — accepted types and recorded batches", () => {
  before(async function () {
    this.timeout(40_000);
    initialConfig = snapshotConfig();
    client = authorizedClient((await ensureOwnerSession()).accessToken);
    folderId = await createFolder(client, "Uploads journeys");
  });

  after(async () => {
    configureMediaModule(initialConfig);
    await client.delete(`/api/media/folders/${folderId}`);
  });

  afterEach(() => {
    configureMediaModule(initialConfig);
  });

  describeTypes();
  describeBatches();
});
