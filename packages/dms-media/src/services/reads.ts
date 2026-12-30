import { assert } from "@antelopejs/interface-api-util";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { UserModel } from "@antelopejs/interface-dms/auth/db";
import { GetClientBaseUrl } from "@antelopejs/interface-dms/client-base-url";
import {
  CreateReadUrl,
  type PresignedReadResponse,
} from "@antelopejs/interface-file-storage";
import { feedingBinding } from "../bindings";
import type { MediaAsset, MediaFolder } from "../db";
import {
  AUTOMATION_AUTHOR,
  DECLARED_CONTENT_AUTHOR,
} from "../declared/records";
import { resolveDerivative } from "../derivatives";
import { folderPathNames } from "../library/folder-stats";
import { fileLink, TRAILING_SLASHES } from "../library/links";
import { publicMediaOrigin } from "../routes/media/controller";
import {
  type MediaRequestContext,
  requireVisibleFolder,
} from "../routes/media/context";
import { isActiveContent } from "../routes/media/delivery-headers";
import { assertDerivableAsset, requirePreset } from "../routes/media/delivery";

const HTTP_UNPROCESSABLE_ENTITY = 422;
const MODULE_AUTHORS = new Map(
  [DECLARED_CONTENT_AUTHOR, AUTOMATION_AUTHOR].map((author) => [
    author._id,
    author.name,
  ]),
);

/** A file with its folder, where that folder sits, who added it and its links. */
export interface FileDescription {
  asset: MediaAsset;
  folder: MediaFolder;
  folderPath: string;
  binding: string | null;
  uploaderName: string | null;
  deliveryUrl: string;
  dashboardUrl: string;
}

export async function uploaderName(createdBy: string): Promise<string | null> {
  const moduleAuthor = MODULE_AUTHORS.get(createdBy);
  if (moduleAuthor) return moduleAuthor;
  const user = await GetModel(UserModel).get(createdBy);
  return user ? user.name || user.email : null;
}

async function dashboardOrigin(): Promise<string> {
  const base = await GetClientBaseUrl().catch(() => undefined);
  return (base ?? "").replace(TRAILING_SLASHES, "");
}

export async function describeFile(
  context: MediaRequestContext,
  asset: MediaAsset,
  deliveryPath: string,
): Promise<FileDescription> {
  const folder = requireVisibleFolder(context, asset.folderId);
  const [uploader, apiOrigin, clientOrigin] = await Promise.all([
    uploaderName(asset.createdBy),
    publicMediaOrigin(),
    dashboardOrigin(),
  ]);
  return {
    asset,
    folder,
    folderPath: folderPathNames(
      [...folder.path, folder._id],
      context.foldersById,
    ).join("/"),
    binding: feedingBinding(folder, context.foldersById) ?? null,
    uploaderName: uploader,
    deliveryUrl: `${apiOrigin}${deliveryPath}`,
    dashboardUrl: `${clientOrigin}${fileLink(asset._id)}`,
  };
}

/**
 * A signed link to the file, or to one of its image sizes, valid
 * `ttlSeconds`. Active content (SVG, XML) is linked only through an image
 * size: the storage serves an original without the delivery's sandbox.
 */
export async function createFileReadUrl(
  context: MediaRequestContext,
  asset: MediaAsset,
  presetId: string | undefined,
  ttlSeconds: number,
): Promise<PresignedReadResponse> {
  let storageKey = asset.storageKey;
  if (presetId) {
    const preset = requirePreset(presetId);
    assertDerivableAsset(asset);
    storageKey = await resolveDerivative(context.assetModel, asset, preset);
  } else {
    assert(
      !isActiveContent(asset.mimetype),
      HTTP_UNPROCESSABLE_ENTITY,
      "$dms_media.refusals.active_content_link",
    );
  }
  return CreateReadUrl(storageKey, ttlSeconds, asset.storage);
}
