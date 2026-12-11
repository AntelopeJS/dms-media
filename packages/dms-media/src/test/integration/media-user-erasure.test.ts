import { randomUUID } from "node:crypto";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { ExecuteHooks, Hook } from "@antelopejs/interface-dms/hooks";
import { expect } from "chai";
import { MediaAssetModel, MediaEventModel, MediaFavoriteModel } from "../../db";
import { DELETED_USER_NAME } from "../../user-erasure";

const TENANT = "media-user-erasure";
const OTHER_TENANT = "media-user-erasure-other";
const DOOMED = "doomed-user";
const BYSTANDER = "bystander-user";

async function insertAsset(tenantId: string, createdBy: string) {
  const [_id] = await GetModel(MediaAssetModel, tenantId).insert({
    folderId: "folder",
    name: `${randomUUID()}.txt`,
    mimetype: "text/plain",
    size: 1,
    storageKey: randomUUID(),
    createdBy,
    visibility: "private",
    mediaRevision: randomUUID(),
    json_retiredFiles: "[]",
  });
  return _id;
}

async function insertEvent(tenantId: string, actorId: string, name: string) {
  await GetModel(MediaEventModel, tenantId).insert({
    kind: "upload",
    actorId,
    actorName: name,
    targetName: "file",
  });
}

async function insertFavorite(tenantId: string, userId: string) {
  await GetModel(MediaFavoriteModel, tenantId).insert({
    userId,
    kind: "asset",
    targetId: randomUUID(),
  });
}

async function seed(tenantId: string) {
  const doomedAsset = await insertAsset(tenantId, DOOMED);
  await insertAsset(tenantId, BYSTANDER);
  await insertFavorite(tenantId, DOOMED);
  await insertFavorite(tenantId, BYSTANDER);
  await insertEvent(tenantId, DOOMED, "Doomed Member");
  await insertEvent(tenantId, BYSTANDER, "Bystander");
  return doomedAsset;
}

/** Every value of every dms-media row of the tenant, as one string. */
async function dump(tenantId: string): Promise<string> {
  return JSON.stringify([
    await GetModel(MediaAssetModel, tenantId).getAll(),
    await GetModel(MediaFavoriteModel, tenantId).getAll(),
    await GetModel(MediaEventModel, tenantId).getAll(),
  ]);
}

describe("USER_DELETED erasure", () => {
  it("leaves no row holding the deleted user's ID and keeps the files", async () => {
    const doomedAsset = await seed(TENANT);
    const untouched = await seed(OTHER_TENANT);
    expect(await dump(TENANT)).to.contain(DOOMED);

    await ExecuteHooks(Hook.USER_DELETED, {
      userId: DOOMED,
      email: "doomed@test.local",
      tenantIds: [TENANT],
      reason: "self",
    });

    expect(await dump(TENANT)).to.not.contain(DOOMED);
    const assets = GetModel(MediaAssetModel, TENANT);
    expect(await assets.getAll()).to.have.length(2);
    expect((await assets.get(doomedAsset))?.createdBy).to.equal("");
    const favorites = await GetModel(MediaFavoriteModel, TENANT).getAll();
    expect(favorites.map((favorite) => favorite.userId)).to.deep.equal([
      BYSTANDER,
    ]);
    const actors = (await GetModel(MediaEventModel, TENANT).getAll()).map(
      (event) => event.actorName,
    );
    expect(actors).to.have.members([DELETED_USER_NAME, "Bystander"]);
    expect(await dump(OTHER_TENANT)).to.contain(DOOMED);
    expect(
      (await GetModel(MediaAssetModel, OTHER_TENANT).get(untouched))?.createdBy,
    ).to.equal(DOOMED);
  });
});
