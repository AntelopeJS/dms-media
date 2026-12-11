import { Logging } from "@antelopejs/interface-core/logging";
import { GetModel } from "@antelopejs/interface-database-decorators";
import type { UserDeletedHookPayload } from "@antelopejs/interface-dms/hooks";
import {
  Hook,
  RegisterHook,
  UnregisterHook,
} from "@antelopejs/interface-dms/hooks";
import { MediaAssetModel, MediaEventModel, MediaFavoriteModel } from "./db";

/** What the activity feed shows for entries whose actor's account is gone. */
export const DELETED_USER_NAME = "Deleted user";

/**
 * Removes a deleted user's ID from every workspace they were a member of: their
 * favourites are deleted, the files they uploaded stay with the workspace with
 * no creator, and their activity entries are anonymized.
 */
async function eraseDeletedUser({
  userId,
  tenantIds,
}: UserDeletedHookPayload): Promise<void> {
  for (const tenantId of tenantIds) {
    const [favorites, assets, events] = await Promise.all([
      GetModel(MediaFavoriteModel, tenantId).deleteForUser(userId),
      GetModel(MediaAssetModel, tenantId).clearCreator(userId),
      GetModel(MediaEventModel, tenantId).anonymizeActor(
        userId,
        DELETED_USER_NAME,
      ),
    ]);
    Logging.Info(
      `[dms-media] erased a deleted member from workspace ${tenantId}: ${favorites} favourites, ${assets} files, ${events} activity entries`,
    );
  }
}

/** Erase a member's rows when the DMS deletes their account. */
export function startUserErasure(): void {
  stopUserErasure();
  RegisterHook(Hook.USER_DELETED, eraseDeletedUser);
}

export function stopUserErasure(): void {
  UnregisterHook(Hook.USER_DELETED, eraseDeletedUser);
}
