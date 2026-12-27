import { IsDuplicateKeyError } from "@antelopejs/interface-database";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { MediaFavoriteModel, type MediaFavoriteKind } from "../db";
import { fixedId } from "../fixed-id";

export interface FavoriteOwner {
  tenantId: string;
  userId: string;
}

export interface StarredTargets {
  assetIds: Set<string>;
  folderIds: Set<string>;
  all: Set<string>;
}

function favoriteModel(owner: FavoriteOwner): MediaFavoriteModel {
  return GetModel(MediaFavoriteModel, owner.tenantId);
}

export async function loadStarredTargets(
  owner: FavoriteOwner,
): Promise<StarredTargets> {
  const favorites = await favoriteModel(owner).listForUser(owner.userId);
  const idsOf = (kind: MediaFavoriteKind) =>
    new Set(
      favorites
        .filter((favorite) => favorite.kind === kind)
        .map((favorite) => favorite.targetId),
    );
  return {
    assetIds: idsOf("asset"),
    folderIds: idsOf("folder"),
    all: new Set(favorites.map((favorite) => favorite.targetId)),
  };
}

export async function setStarred(
  owner: FavoriteOwner,
  kind: MediaFavoriteKind,
  targetId: string,
  starred: boolean,
): Promise<void> {
  const { tenantId, userId } = owner;
  const model = favoriteModel(owner);
  const existing = await model.listForTarget(userId, kind, targetId);
  if (!starred) {
    await Promise.all(existing.map((favorite) => model.delete(favorite._id)));
    return;
  }
  if (existing.length > 0) return;
  try {
    await model.insert({
      _id: fixedId("dms-media:favorite", tenantId, userId, kind, targetId),
      userId,
      kind,
      targetId,
    });
  } catch (error) {
    if (!IsDuplicateKeyError(error)) throw error;
  }
}

/** Drops every member's stars on targets that no longer exist. */
export async function forgetFavorites(
  tenantId: string,
  targetIds: string[],
): Promise<void> {
  await GetModel(MediaFavoriteModel, tenantId).removeTargets(targetIds);
}
