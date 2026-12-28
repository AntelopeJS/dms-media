import { request, type IncomingMessage } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { uploadAsset } from "../helpers/assets";
import { createdBody, readBody } from "../helpers/bodies";
import { authorizedClient, getBaseUrl } from "../helpers/http";
import { ensureOwnerSession } from "../helpers/owner";
import { readZip } from "../helpers/zip";

const HTTP_OK = 200;
const MEBIBYTE = 1024 * 1024;
const SMALL_FILE_BYTES = 3 * MEBIBYTE;
const LARGE_FILE_BYTES = 12 * MEBIBYTE;
const FILES_PER_SIZE = 6;
const HELD_LIMIT_BYTES = 20 * MEBIBYTE;
const SETTLE_MS = 500;
const RELEASE_TIMEOUT_MS = 10_000;
const POLL_MS = 25;

/**
 * Bytes of file content the process still references. One collection may leave
 * freed buffers counted; a second one settles the count.
 */
function heldBytes(): number {
  setFlagsFromString("--expose-gc");
  runInNewContext("gc(); gc();");
  return process.memoryUsage().arrayBuffers;
}

/** The bytes held over `before` once they fall under `limit`, or at the end of the wait. */
async function heldOnceUnder(limit: number, before: number): Promise<number> {
  const deadline = Date.now() + RELEASE_TIMEOUT_MS;
  let held = heldBytes() - before;
  while (held >= limit && Date.now() < deadline) {
    await sleep(POLL_MS);
    held = heldBytes() - before;
  }
  return held;
}

/**
 * Asks for a zip and answers its response before anything reads the body. The
 * connection is new: a mock of another suite keeps the calls it saw, and with
 * them the connection of their request and the last response sent on it.
 */
function openZip(folderId: string, token: string): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    request(`${getBaseUrl()}/api/media/folders/${folderId}/zip`, {
      method: "POST",
      agent: false,
      headers: {
        Authorization: `Bearer ${token}`,
        "x-antelopejs-namespace": "default",
      },
    })
      .on("response", resolve)
      .on("error", reject)
      .end();
  });
}

describe("[integration] media zip downloads — memory follows the reader", () => {
  let client: AxiosInstance;
  let token: string;
  let folderId: string;

  before(async function () {
    this.timeout(60_000);
    token = (await ensureOwnerSession()).accessToken;
    client = authorizedClient(token);
    const folder = await client.post("/api/media/folders", { name: "Zips" });
    folderId = readBody(folder, createdBody).id;
    for (let index = 0; index < FILES_PER_SIZE; index += 1)
      for (const size of [SMALL_FILE_BYTES, LARGE_FILE_BYTES])
        await uploadAsset(
          client,
          folderId,
          `${size}-${index}.txt`,
          "text/plain",
          Buffer.alloc(size, String(index)),
        );
  });

  after(async () => {
    await client.delete(`/api/media/folders/${folderId}`);
  });

  it("holds little of the archive while the client waits, and nothing once it leaves", async () => {
    const before = heldBytes();
    const waiting = await openZip(folderId, token);
    expect(waiting.statusCode).to.equal(HTTP_OK);
    await sleep(SETTLE_MS);
    expect(heldBytes() - before, "waiting").to.be.below(HELD_LIMIT_BYTES);
    waiting.destroy();
    expect(await heldOnceUnder(MEBIBYTE, before), "left").to.be.below(MEBIBYTE);
  });

  it("sends every byte to a client that reads after a pause", async () => {
    const response = await openZip(folderId, token);
    await sleep(SETTLE_MS);
    const entries = readZip(Buffer.concat(await response.toArray()));
    expect(entries).to.have.length(2 * FILES_PER_SIZE);
    for (const { name, bytes } of entries) {
      const [size, index] = name.replace(".txt", "").split("-");
      expect(bytes.equals(Buffer.alloc(Number(size), index)), name).to.equal(
        true,
      );
    }
  });
});
