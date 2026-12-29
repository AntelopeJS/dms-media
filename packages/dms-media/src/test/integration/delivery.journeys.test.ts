import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { rawGet, uploadAsset } from "../helpers/assets";
import { aclFolder, memberHolding } from "../helpers/member-rights";
import { authorizedClient } from "../helpers/http";
import { ensureOwnerSession } from "../helpers/owner";
import { solidPng } from "../helpers/png";

const HTTP_FOUND = 302;
const SETUP_TIMEOUT_MS = 40_000;
const PNG_SIDE = 20;
const READERS_PERMISSION = "delivery.readers";

let owner: AxiosInstance;
const folderIds: string[] = [];

describe("[integration] media delivery — the journeys of the link", () => {
  before(async function () {
    this.timeout(SETUP_TIMEOUT_MS);
    owner = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  after(async () => {
    for (const id of folderIds) await owner.delete(`/api/media/folders/${id}`);
  });

  it("a-reader-of-the-folder-opens-a-private-file: a member whose role holds only the read right on a folder is redirected to the stored bytes", async () => {
    const readable = await aclFolder(owner, "Readers", READERS_PERMISSION, [
      "read",
    ]);
    folderIds.push(readable);
    const bytes = await solidPng(PNG_SIDE, PNG_SIDE);
    const open = await uploadAsset(
      owner,
      readable,
      "open.png",
      "image/png",
      bytes,
    );
    const reader = await memberHolding("Reader", [READERS_PERMISSION]);
    const allowed = await rawGet(
      `/media/${open.id}/${encodeURIComponent(open.name)}`,
      reader.accessToken,
    );
    expect(allowed.status).to.equal(HTTP_FOUND);
  });
});
