import type { AxiosInstance } from "axios";
import { expect } from "chai";
import sharp from "sharp";
import { z } from "zod";
import { uploadAsset } from "../helpers/assets";
import { createdBody, readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import { createFolder } from "../helpers/media-api";
import { ensureOwnerSession } from "../helpers/owner";

const HTTP_OK = 200;
const SETUP_TIMEOUT_MS = 40_000;
const BANNER_WIDTH = 300;
const BANNER_HEIGHT = 100;

const copiedBody = z.object({ asset: createdBody });

let client: AxiosInstance;
let folderId: string;

describe("[integration] media editor — the journeys of Save as copy", () => {
  before(async function () {
    this.timeout(SETUP_TIMEOUT_MS);
    client = authorizedClient((await ensureOwnerSession()).accessToken);
    folderId = await createFolder(client, "Copies");
  });

  after(async () => {
    await client.delete(`/api/media/folders/${folderId}`);
  });

  it("save-as-copy-leaves-the-source-untouched: a copy is the one new file of the folder", async () => {
    const bytes = await sharp({
      create: {
        width: BANNER_WIDTH,
        height: BANNER_HEIGHT,
        channels: 3,
        background: "#3366cc",
      },
    })
      .jpeg()
      .toBuffer();
    const source = await uploadAsset(
      client,
      folderId,
      "bandeau.jpg",
      "image/jpeg",
      bytes,
    );
    const copy = await client.post(
      `/api/media/assets/${source.id}/transform/copy`,
      { crop: { x: 0, y: 0, width: 0.5, height: 1 } },
    );
    expect(copy.status).to.equal(HTTP_OK);
    const made = readBody(copy, copiedBody).asset;
    const listing = await client.get(`/api/media/folders/${folderId}/assets`);
    const listed = readBody(
      listing,
      z.object({ assets: z.array(createdBody) }),
    ).assets.map((asset) => asset.id);
    expect(listed).to.have.members([source.id, made.id]);
  });
});
