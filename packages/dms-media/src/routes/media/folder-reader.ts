import { assert } from "@antelopejs/interface-api-util";
import { GetEffectiveUserPermissions } from "@antelopejs/interface-dms/permissions";
import { getRequestTenantId } from "@antelopejs/interface-dms/request-tenant";
import {
  type AclActor,
  filterGrantablePermissions,
  resolveFolderAccess,
} from "../../acl";
import { ensureTenantBindings } from "../../bindings";
import { getMediaConfig } from "../../config";
import type { MediaAsset, MediaFolder, MediaFolderModel } from "../../db";
import { MEDIA_ERRORS } from "../../validation/media.schema";
import type { ActorAccessDeps, MediaContextDeps } from "./context";

const HTTP_NOT_FOUND = 404;

interface ResolvedActor extends AclActor {
  permissions: Set<string>;
}

export async function resolveActor(
  deps: ActorAccessDeps,
): Promise<ResolvedActor> {
  const member = await deps.memberModel.getByUser(deps.user._id);
  const roleIds = member?.roleIds ?? [];
  const rawPermissions = await GetEffectiveUserPermissions(
    deps.user,
    deps.tenantId,
    roleIds,
    deps.roleModel,
  );
  return {
    permissions: await filterGrantablePermissions(rawPermissions),
    roleIds,
  };
}

async function loadLineage(
  folderModel: MediaFolderModel,
  folderId: string,
): Promise<MediaFolder[]> {
  const lineage = new Map<string, MediaFolder>();
  let nextId: string | undefined = folderId;
  while (nextId && !lineage.has(nextId)) {
    const folder: MediaFolder | undefined = await folderModel.get(nextId);
    if (!folder) break;
    lineage.set(folder._id, folder);
    nextId = folder.parentId;
  }
  return [...lineage.values()];
}

interface FolderReader {
  permissions: Set<string>;
  /** Unset when the folder is missing or the actor may not read it. */
  folder: MediaFolder | undefined;
}

/**
 * The folder when the actor may read it, as `resolveActorAccess` decides it,
 * from its ancestors alone: a folder's rights come from no other folder.
 */
export async function resolveFolderReader(
  deps: ActorAccessDeps,
  folderId: string,
): Promise<FolderReader> {
  const actor = await resolveActor(deps);
  await ensureTenantBindings(deps.tenantId, deps.folderModel);
  const lineage = await loadLineage(deps.folderModel, folderId);
  const { rootAcl } = getMediaConfig();
  const { readable } = resolveFolderAccess(lineage, actor, rootAcl);
  return {
    permissions: actor.permissions,
    folder: lineage.find(
      (folder) => folder._id === folderId && readable.has(folderId),
    ),
  };
}

interface ReadableFile {
  asset: MediaAsset;
  folder: MediaFolder;
  permissions: ReadonlySet<string>;
}

/**
 * The live file `assetId` names, its folder and the caller's permissions;
 * 404 when the caller may not read that folder. For routes that name no
 * other folder: it loads the folder's ancestors, not the tenant's folders.
 */
export async function resolveReadableFile(
  deps: MediaContextDeps,
  assetId: string,
): Promise<ReadableFile> {
  const asset = await deps.assetModel.get(assetId);
  assert(
    asset && !asset.isDeleting,
    HTTP_NOT_FOUND,
    MEDIA_ERRORS.assetNotFound,
  );
  const { folder, permissions } = await resolveFolderReader(
    {
      tenantId: getRequestTenantId(deps.ctx),
      user: deps.user,
      folderModel: deps.folderModel,
      roleModel: deps.roleModel,
      memberModel: deps.memberModel,
    },
    asset.folderId,
  );
  assert(folder, HTTP_NOT_FOUND, MEDIA_ERRORS.assetNotFound);
  return { asset, folder, permissions };
}
