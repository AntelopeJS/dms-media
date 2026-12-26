import { Logging } from "@antelopejs/interface-core/logging";
import { DeleteFile } from "@antelopejs/interface-file-storage";
import type { MediaUpload, MediaUploadModel } from "./db";

/**
 * Deletes a staged file, then its upload record. When the storage refuses the
 * delete, answers false and keeps the record, so the staging purge tries again.
 */
export async function discardStagedUpload(
  uploadModel: MediaUploadModel,
  { resourceKey, storage }: Pick<MediaUpload, "resourceKey" | "storage">,
): Promise<boolean> {
  try {
    await DeleteFile(resourceKey, storage);
  } catch (error) {
    Logging.Warn(`Staged file '${resourceKey}' was not deleted:`, error);
    return false;
  }
  await uploadModel.forgetKey(resourceKey);
  return true;
}
