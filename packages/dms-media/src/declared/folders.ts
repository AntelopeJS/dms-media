import type {
  MediaDeclarationResult,
  MediaFolderDeclaration,
} from "@antelopejs/interface-dms-media";
import { serializeAcl } from "../acl";
import { bindingHoldsSubfolders, ensureTenantBindings } from "../bindings";
import type { MediaFolder } from "../db";
import { recordMediaEvent } from "../library/events";
import { buildChildPath, hasSiblingNamed } from "../routes/media/folders";
import {
  declaredFolderSchema,
  type DeclaredFolderInput,
} from "../validation/declared.schema";
import { IsDuplicateKeyError } from "@antelopejs/interface-database";
import {
  DECLARED_CONTENT_AUTHOR,
  declaredId,
  type DeclaredModels,
  declaredModels,
  MediaDeclarationError,
  parseDeclaration,
  rememberDeclaration,
  settlePendingDeclaration,
  withDeclarationLock,
} from "./records";
import { isString } from "../guards";

type ParentTarget = NonNullable<DeclaredFolderInput["parent"]>;

/** The declared folder key a parent names, written as a string or as `{ key }`. */
function parentKeyOf(parent: ParentTarget | undefined): string | undefined {
  if (isString(parent)) return parent;
  return parent && "key" in parent ? parent.key : undefined;
}

/**
 * The folder declared under `key`. Throws when no module declared it, since
 * that is a mistake in the calling code, or when it was deleted since.
 */
export async function findDeclaredFolder(
  models: DeclaredModels,
  key: string,
  fail: (reason: string) => never,
): Promise<MediaFolder> {
  await settlePendingDeclaration(models.tenantId, "folder", key);
  const record = await models.declarationModel.findByKey("folder", key);
  if (!record)
    fail(
      `'${key}' is not a declared folder: declare it with EnsureMediaFolder first`,
    );
  const folder = await models.folderModel.get(record.targetId);
  if (!folder) fail(`the folder declared as '${key}' was deleted`);
  return folder;
}

/** The folder bound to an asset field, provisioned like the dashboard does. */
export async function findBoundFolder(
  models: DeclaredModels,
  binding: string,
  fail: (reason: string) => never,
): Promise<MediaFolder> {
  await ensureTenantBindings(models.tenantId, models.folderModel);
  const folder = await models.folderModel.getByBinding(binding);
  if (!folder)
    fail(
      `no folder is bound to '${binding}': register the binding with AssetType or RegisterAssetBinding first`,
    );
  return folder;
}

/** The parent each folder being declared waits for, both by their declared ids. */
const awaitedParents = new Map<string, string>();

/**
 * The folder declared under `parentKey`, waiting for it when it is declared
 * alongside `key`. Refuses a parent that itself waits for `key`: neither
 * declaration would ever end.
 */
async function findDeclaredParent(
  models: DeclaredModels,
  key: string,
  parentKey: string,
  fail: (reason: string) => never,
): Promise<MediaFolder> {
  const id = declaredId(models.tenantId, "folder", key);
  const parentId = declaredId(models.tenantId, "folder", parentKey);
  let awaited: string | undefined = parentId;
  while (awaited && awaited !== id) awaited = awaitedParents.get(awaited);
  if (awaited) fail(`its parents form a loop through '${parentKey}'`);
  awaitedParents.set(id, parentId);
  try {
    return await findDeclaredFolder(models, parentKey, fail);
  } finally {
    awaitedParents.delete(id);
  }
}

async function findParentFolder(
  models: DeclaredModels,
  key: string,
  parent: ParentTarget,
  fail: (reason: string) => never,
): Promise<MediaFolder> {
  if (isString(parent)) return findDeclaredParent(models, key, parent, fail);
  if ("key" in parent) return findDeclaredParent(models, key, parent.key, fail);
  const { binding } = parent;
  const folder = await findBoundFolder(models, binding, fail);
  if (!bindingHoldsSubfolders(binding))
    fail(
      `the folder linked to '${binding}' cannot hold subfolders: register its binding with subfolders: true`,
    );
  return folder;
}

async function createFolder(
  models: DeclaredModels,
  declaration: DeclaredFolderInput,
  parent: MediaFolder | undefined,
): Promise<MediaDeclarationResult> {
  const id = declaredId(models.tenantId, "folder", declaration.key);
  const missing = new MediaDeclarationError(
    "folder",
    declaration.key,
    "the folder could not be created",
  );
  const folders = await models.folderModel.getAll();
  if (hasSiblingNamed(folders, declaration.name, parent?._id, id))
    throw new MediaDeclarationError(
      "folder",
      declaration.key,
      `a folder named '${declaration.name}' already exists there`,
    );
  try {
    await models.folderModel.insert({
      _id: id,
      name: declaration.name,
      parentId: parent?._id,
      path: buildChildPath(parent),
      visibility: declaration.visibility,
      json_acl: serializeAcl(declaration.acl),
    });
  } catch (error) {
    if (!IsDuplicateKeyError(error)) throw error;
    if (!(await models.folderModel.get(id))) throw missing;
    return { status: "kept", id };
  }
  const folder = await models.folderModel.get(id);
  if (!folder) throw missing;
  await recordMediaEvent(
    { tenantId: models.tenantId, user: DECLARED_CONTENT_AUTHOR },
    {
      kind: "folder.create",
      targetName: folder.name,
      folderId: parent?._id,
      details: { targetId: folder._id },
    },
  );
  return { status: "created", id };
}

async function applyFolderDeclaration(
  declaration: DeclaredFolderInput,
): Promise<MediaDeclarationResult> {
  const models = declaredModels(declaration.tenantId);
  const record = await models.declarationModel.findByKey(
    "folder",
    declaration.key,
  );
  if (record) return { status: "kept", id: record.targetId };
  const fail = (reason: string): never => {
    throw new MediaDeclarationError("folder", declaration.key, reason);
  };
  const parent = declaration.parent
    ? await findParentFolder(models, declaration.key, declaration.parent, fail)
    : undefined;
  const result = await createFolder(models, declaration, parent);
  await rememberDeclaration(models, "folder", declaration.key, result.id);
  return result;
}

/** Implements `EnsureMediaFolder`. */
export async function ensureDeclaredFolder(
  input: MediaFolderDeclaration,
): Promise<MediaDeclarationResult> {
  const declaration = parseDeclaration("folder", input, declaredFolderSchema);
  if (parentKeyOf(declaration.parent) === declaration.key)
    throw new MediaDeclarationError(
      "folder",
      declaration.key,
      "a folder cannot be its own parent",
    );
  return withDeclarationLock(
    declaration.tenantId,
    "folder",
    declaration.key,
    () => applyFolderDeclaration(declaration),
  );
}
