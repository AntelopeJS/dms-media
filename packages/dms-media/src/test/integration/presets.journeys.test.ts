import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { z } from "zod";
import { uploadAsset } from "../helpers/assets";
import { readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import { aclFolder, memberHolding } from "../helpers/member-rights";
import { ensureOwnerSession } from "../helpers/owner";
import { noisyImage } from "../helpers/renderings";

const HTTP_OK = 200;
const READ_PERMISSION = "presets-journeys.reader";

const thumbRowBody = z.object({
  presets: z.array(
    z.object({
      id: z.string(),
      exampleUrl: z.string().nullable(),
      examplePreviewUrl: z.string().nullable(),
    }),
  ),
});

let owner: AxiosInstance;

async function readThumbRow(client: AxiosInstance) {
  const response = await client.get("/api/media/presets");
  expect(response.status).to.equal(HTTP_OK);
  const row = readBody(response, thumbRowBody).presets.find(
    (preset) => preset.id === "thumb",
  );
  expect(row, "the thumb size").to.not.equal(undefined);
  return row;
}

describe("[integration] presets journeys — image examples", () => {
  before(async function () {
    this.timeout(40_000);
    owner = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  it("the-sizes-api-gives-copyable-examples: a library that reads no image has no example, then one built on its only private image", async () => {
    const readable = await aclFolder(
      owner,
      "Presets journeys readable",
      READ_PERMISSION,
      ["read"],
    );
    try {
      const member = await memberHolding("PresetsReader", [READ_PERMISSION]);
      const none = await readThumbRow(member.client);
      expect(none?.exampleUrl).to.equal(null);
      expect(none?.examplePreviewUrl).to.equal(null);
      const photo = await uploadAsset(
        owner,
        readable,
        "exemple été.png",
        "image/png",
        await noisyImage(50, 40, "png"),
      );
      const path = `/media/${photo.id}/thumb/${encodeURIComponent(photo.name)}`;
      const privateOnly = await readThumbRow(member.client);
      expect(privateOnly?.examplePreviewUrl).to.equal(path);
      expect(privateOnly?.exampleUrl?.endsWith(path)).to.equal(true);
    } finally {
      await owner.delete(`/api/media/folders/${readable}`);
    }
  });
});
