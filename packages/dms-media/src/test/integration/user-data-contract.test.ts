import { randomUUID } from "node:crypto";
import { GetModel } from "@antelopejs/interface-database-decorators";
import {
  assertUserDataContract,
  type UserDataSubject,
} from "@antelopejs/interface-dms/user-data-contract";
import { MEDIA_TABLES, MediaAssetModel, MediaFolderModel } from "../../db";
import { setStarred } from "../../library/favorites";
import {
  prepareFile,
  recordAddedFile,
  storeNewFile,
} from "../../services/add-file";

const FILE_NAME = "user-data-contract.txt";
const FILE_TYPE = "text/plain";

async function createFolder(tenantId: string) {
  const folders = GetModel(MediaFolderModel, tenantId);
  const [folderId] = await folders.insert({
    name: `user-data-contract-${randomUUID()}`,
    path: [],
    visibility: "private",
  });
  const folder = folderId ? await folders.get(folderId) : undefined;
  if (!folder) throw new Error("the contract's folder was not stored");
  return folder;
}

/** Uploads a file as the member, records its activity entry and stars it. */
async function storeMemberRows({
  userId,
  email,
  tenantId,
}: UserDataSubject): Promise<void> {
  const assetModel = GetModel(MediaAssetModel, tenantId);
  const file = await prepareFile(
    { assetModel, name: FILE_NAME, mimetype: FILE_TYPE },
    Buffer.from("user data contract"),
  );
  const { asset } = await storeNewFile(
    {
      tenantId,
      assetModel,
      folder: await createFolder(tenantId),
      name: FILE_NAME,
      createdBy: userId,
      id: randomUUID(),
    },
    file,
  );
  if (!asset) throw new Error("the contract's file was not stored");
  await recordAddedFile(
    { tenantId, user: { _id: userId, name: "", email } },
    asset,
    "upload",
  );
  await setStarred({ tenantId, userId }, "asset", asset._id, true);
}

describe("user data contract", () => {
  it("erases every media row naming a deleted member and exports every row of the tenant", async () => {
    await assertUserDataContract({
      userData: "erased",
      tables: Object.values(MEDIA_TABLES),
      store: storeMemberRows,
    });
  });
});
