import { randomUUID } from "node:crypto";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { FileExists } from "@antelopejs/interface-file-storage";
import { expect } from "chai";
import { deleteFolderAction } from "../../automation/actions/delete-folder";
import { MediaAssetModel, MediaFolderModel } from "../../db";
import { uploadStorageBytes } from "../../derivatives";
import { deleteFolderTree } from "../../routes/media/folders";
import { declaredFolder, newTenant, stepCtx } from "../helpers/automation";

const TENANT = "folder-cascade";
const TEST_TIMEOUT_MS = 20 * 1000;

async function insertFolder(
  model: MediaFolderModel,
  _id: string,
  parentId?: string,
): Promise<void> {
  await model.insert({
    _id,
    name: _id,
    parentId,
    path: [],
    visibility: "private",
  });
}

async function insertAsset(
  model: MediaAssetModel,
  folderId: string,
  options: { isDeleting?: boolean; retireOwnKey?: boolean } = {},
): Promise<{ id: string; storageKey: string }> {
  const _id = randomUUID();
  const storageKey = await uploadStorageBytes(
    Buffer.from("cascade"),
    "asset.txt",
    "text/plain",
    randomUUID(),
    undefined,
  );
  await model.insert({
    _id,
    folderId,
    name: "asset.txt",
    mimetype: "text/plain",
    size: 7,
    storageKey,
    createdBy: "test",
    visibility: "inherit",
    isDeleting: options.isDeleting,
    mediaRevision: randomUUID(),
    json_retiredFiles: JSON.stringify(options.retireOwnKey ? [storageKey] : []),
  });
  return { id: _id, storageKey };
}

describe("[integration] folder deletion cascade", function () {
  this.timeout(TEST_TIMEOUT_MS);
  let folderModel: MediaFolderModel;
  let assetModel: MediaAssetModel;

  before(() => {
    folderModel = GetModel(MediaFolderModel, TENANT);
    assetModel = GetModel(MediaAssetModel, TENANT);
  });

  afterEach(async () => {
    await folderModel.table.delete().run();
    await assetModel.table.delete().run();
  });

  it("removes children and assets written after the request snapshot", async () => {
    await insertFolder(folderModel, "root");
    await insertFolder(folderModel, "known", "root");
    await insertFolder(folderModel, "late", "known");
    await insertFolder(folderModel, "late-grandchild", "late");
    await insertFolder(folderModel, "kept");
    await insertAsset(assetModel, "root");
    await insertAsset(assetModel, "late-grandchild");
    const keptAsset = await insertAsset(assetModel, "kept");

    await deleteFolderTree({ folderModel, assetModel }, ["root", "known"]);

    const folders = await folderModel.getAll();
    expect(folders.map((folder) => folder._id)).to.deep.equal(["kept"]);
    const assets = await assetModel.getAll();
    expect(assets.map((asset) => asset._id)).to.deep.equal([keptAsset.id]);
  });
});

describe("[integration] folder deletion of a file already being deleted", function () {
  this.timeout(TEST_TIMEOUT_MS);

  it("finishes the cleanup of a tombstoned file and counts only the files it deleted", async () => {
    const tenantId = await newTenant();
    const folderId = await declaredFolder(tenantId, "half-deleted");
    const assets = GetModel(MediaAssetModel, tenantId);
    const live = await insertAsset(assets, folderId);
    const tombstoned = await insertAsset(assets, folderId, {
      isDeleting: true,
      retireOwnKey: true,
    });

    const deleted = await deleteFolderAction.execute(
      { tenantId, folderId },
      stepCtx(),
    );

    expect(deleted).to.deep.include({ deletedFiles: 1, deletedFolders: 1 });
    expect(await assets.get(live.id)).to.equal(undefined);
    expect(await assets.get(tombstoned.id)).to.equal(undefined);
    expect(await FileExists(tombstoned.storageKey)).to.equal(false);
  });
});
