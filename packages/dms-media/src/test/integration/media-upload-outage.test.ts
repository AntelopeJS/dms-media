import { mock } from "node:test";
import type { AxiosInstance } from "axios";
import { assert, expect } from "chai";
import { FileExists, internal } from "@antelopejs/interface-file-storage";
import { z } from "zod";
import { MediaAssetModel } from "../../db";
import { uploadAsset } from "../helpers/assets";
import { readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import { createFolder, deleteOk } from "../helpers/media-api";
import { ensureOwnerSession } from "../helpers/owner";
import { solidPng } from "../helpers/png";
import { patchMethod } from "../helpers/prototype";
import { confirm, stage } from "../helpers/uploads";

const HTTP_OK = 200;
const HTTP_SERVER_ERROR = 500;

const confirmedBody = z.object({ asset: z.object({ width: z.number() }) });

/** Makes the insert of a file's row fail during `run`, and answers the storage key it would have recorded. */
async function storageKeyOfFailedInsert(
  run: () => Promise<void>,
): Promise<string> {
  const keys: string[] = [];
  const restore = patchMethod<MediaAssetModel, "insert">(
    MediaAssetModel.prototype,
    "insert",
    () => async (row) => {
      if (Array.isArray(row) || row.storageKey === undefined)
        throw new Error("Expected the insert of one stored file");
      keys.push(row.storageKey);
      throw new Error("The database is unreachable");
    },
  );
  try {
    await run();
  } finally {
    restore();
  }
  const [key] = keys;
  assert.isDefined(key, "an insert was tried");
  return key;
}

describe("[integration] media uploads — a storage or database outage", () => {
  let client: AxiosInstance;
  let folderId: string;

  before(async function () {
    this.timeout(40_000);
    client = authorizedClient((await ensureOwnerSession()).accessToken);
    folderId = await createFolder(client, "Upload outage");
  });

  after(() => deleteOk(client, `/folders/${folderId}`));

  it("keeps a photo the storage could not hand back, and adds it when the confirm is sent again", async () => {
    const { resourceKey } = await stage(client, folderId, {
      filename: "outage.png",
      mimetype: "image/png",
      body: await solidPng(8, 6),
    });
    const send = () => confirm(client, folderId, resourceKey, "outage.png");
    const outage = mock.method(internal, "readFile", async () => {
      throw new Error("connect ECONNREFUSED");
    });
    try {
      expect((await send()).status).to.equal(HTTP_SERVER_ERROR);
    } finally {
      outage.mock.restore();
    }
    const retried = await send();
    expect(retried.status).to.equal(HTTP_OK);
    expect(readBody(retried, confirmedBody).asset.width).to.equal(8);
  });

  it("leaves no file behind when the row of an upload cannot be written", async () => {
    const { resourceKey } = await stage(client, folderId, {
      filename: "unrecorded.txt",
      mimetype: "text/plain",
      body: Buffer.from("bytes"),
    });
    const storageKey = await storageKeyOfFailedInsert(async () => {
      const failed = await confirm(
        client,
        folderId,
        resourceKey,
        "unrecorded.txt",
      );
      expect(failed.status).to.equal(HTTP_SERVER_ERROR);
    });
    expect(await FileExists(storageKey)).to.equal(false);
  });

  it("leaves no file behind when the row of an edited copy cannot be written", async () => {
    const source = await uploadAsset(
      client,
      folderId,
      "copied.png",
      "image/png",
      await solidPng(8, 6),
    );
    const storageKey = await storageKeyOfFailedInsert(async () => {
      const failed = await client.post(
        `/api/media/assets/${source.id}/transform/copy`,
        { rotate: 90 },
      );
      expect(failed.status).to.equal(HTTP_SERVER_ERROR);
    });
    expect(await FileExists(storageKey)).to.equal(false);
  });
});
