import { MediaApiController } from "./controller";
import { randomUUID } from "node:crypto";
import { buffer } from "node:stream/consumers";
import {
  HTTPResult,
  IsHTTPResult,
  JSONBody,
  Post,
} from "@antelopejs/interface-api";
import { assert, assertValidation } from "@antelopejs/interface-api-util";
import {
  CreateUploadUrl,
  type FileMetadata,
  GetFileMetadata,
  isStagedKey,
  PromoteFile,
  ReadFile,
  stripStagingPrefix,
} from "@antelopejs/interface-file-storage";
import { TenantScopedModel } from "@antelopejs/interface-dms/tenant-scoped-model";
import { feedingBinding } from "../../bindings";
import { getMediaConfig } from "../../config";
import { ORIGINAL_FILENAME_METADATA_KEY } from "../../constants";
import { MediaUploadModel } from "../../db";
import { loadNamesContaining } from "../../library/listing";
import { insertStoredAsset } from "../../services/add-file";
import { discardStagedUpload } from "../../staged-uploads";
import {
  assertUploadTypeAllowed,
  assertWithinQuota,
  checkedStoredType,
  type ImageProbe,
  probeImage,
  UploadRefusedError,
} from "../../upload-checks";
import { copyStem, suggestFreeNames } from "../../upload-names";
import {
  confirmUploadSchema,
  presignSchema,
  rejectInvalid,
} from "../../validation/media.schema";
import {
  abortUploadSchema,
  uploadNamesSchema,
} from "../../validation/upload.schema";
import { type MediaRequestContext, requireFolderRight } from "./context";
import { buildAssetDto } from "./dto";

export type { UploadRefusal } from "../../upload-checks";

const HTTP_BAD_REQUEST = 400;

/** Answers a refused file with its reason, for the queue to explain it. */
async function answerRefusal<T>(check: () => T | Promise<T>): Promise<T> {
  try {
    return await check();
  } catch (error) {
    if (!(error instanceof UploadRefusedError)) throw error;
    throw new HTTPResult(error.status, {
      reason: error.reason,
      message: error.message,
      ...error.details,
    });
  }
}

function mediaUploadPath(tenantId: string, folderId: string): string {
  return `media/${tenantId}/${folderId}`;
}

async function readStoredFile(
  storageKey: string,
  storage: string | undefined,
): Promise<Buffer> {
  return buffer((await ReadFile(storageKey, storage)).body);
}

async function readImage(
  resourceKey: string,
  metadata: FileMetadata,
): Promise<ImageProbe> {
  const storage = getMediaConfig().storage;
  return probeImage(
    () => readStoredFile(resourceKey, storage),
    metadata.mimetype,
    metadata.size,
  );
}

function fieldBindingOf(
  { foldersById }: MediaRequestContext,
  folderId: string,
): string | undefined {
  return feedingBinding(foldersById.get(folderId), foldersById);
}

async function assertUploadAccepted(
  context: MediaRequestContext,
  folderId: string,
  filename: string,
  file: Pick<FileMetadata, "mimetype" | "size">,
): Promise<void> {
  assertUploadTypeAllowed(
    fieldBindingOf(context, folderId),
    filename,
    file.mimetype,
  );
  await assertWithinQuota(context.assetModel, file.size);
}

export class MediaUploadController extends MediaApiController {
  @TenantScopedModel(MediaUploadModel)
  declare uploadModel: MediaUploadModel;

  @Post("/upload/presign")
  async presign(@JSONBody() body: unknown) {
    const { folderId, filename, size, mimetype } = rejectInvalid(() =>
      presignSchema.parse(body),
    );
    const context = await this.resolveContext();
    requireFolderRight(context, folderId, "write");
    await answerRefusal(() =>
      assertUploadAccepted(context, folderId, filename, { mimetype, size }),
    );
    const storage = getMediaConfig().storage;
    const presigned = await CreateUploadUrl(
      {
        filename,
        size,
        mimetype,
        path: mediaUploadPath(context.tenantId, folderId),
        metadata: { [ORIGINAL_FILENAME_METADATA_KEY]: filename },
        staging: true,
      },
      undefined,
      storage,
    );
    await this.uploadModel.insert({
      resourceKey: presigned.resourceKey,
      storage,
    });
    return presigned;
  }

  /** Free names for files about to land in a folder, for "Keep both". */
  @Post("/upload/names")
  async names(@JSONBody() body: unknown) {
    const { folderId, filenames } = rejectInvalid(() =>
      uploadNamesSchema.parse(body),
    );
    const context = await this.resolveContext();
    requireFolderRight(context, folderId, "write");
    const existing = await loadNamesContaining(
      context.assetModel,
      folderId,
      filenames.map(copyStem),
    );
    return { names: suggestFreeNames(existing, filenames) };
  }

  @Post("/upload/abort")
  async abort(@JSONBody() body: unknown) {
    const { folderId, resourceKey } = assertValidation(body, (v) =>
      abortUploadSchema.parse(v),
    );
    const context = await this.resolveContext();
    await this.assertStagedFor(context, folderId, resourceKey);
    if (context.foldersById.has(folderId))
      requireFolderRight(context, folderId, "write");
    await this.discardStaged(resourceKey);
    return { ok: true };
  }

  /**
   * Adds a staged file to the library. A refused file is deleted; an outage
   * keeps it staged, so the same confirm can be sent again.
   */
  @Post("/upload/confirm")
  async confirm(@JSONBody() body: unknown) {
    const { folderId, resourceKey, filename, batchId } = rejectInvalid(() =>
      confirmUploadSchema.parse(body),
    );
    const context = await this.resolveContext();
    await this.assertStagedFor(context, folderId, resourceKey);
    try {
      return await this.createAsset(context, {
        folderId,
        resourceKey,
        filename,
        batchId,
      });
    } catch (error) {
      if (IsHTTPResult(error) && this.mayDiscard(context, folderId))
        await this.discardStaged(resourceKey);
      throw error;
    }
  }

  /** The key of an upload this workspace presigned for the folder, still in staging. */
  private async assertStagedFor(
    context: MediaRequestContext,
    folderId: string,
    resourceKey: string,
  ): Promise<void> {
    const presigned = await this.uploadModel.getBy("resourceKey", resourceKey);
    assert(
      isStagedKey(resourceKey) && presigned.length > 0,
      HTTP_BAD_REQUEST,
      "$dms_media.refusals.resource_key_not_staged",
    );
    assert(
      stripStagingPrefix(resourceKey).startsWith(
        `${mediaUploadPath(context.tenantId, folderId)}/`,
      ),
      HTTP_BAD_REQUEST,
      "$dms_media.refusals.resource_key_wrong_folder",
    );
  }

  /** A deleted folder or a writer's own failed upload: nobody else's file. */
  private mayDiscard(context: MediaRequestContext, folderId: string): boolean {
    return (
      !context.foldersById.has(folderId) ||
      context.access.writable.has(folderId)
    );
  }

  private async discardStaged(resourceKey: string): Promise<void> {
    const [upload] = await this.uploadModel.getBy("resourceKey", resourceKey);
    await discardStagedUpload(
      this.uploadModel,
      upload ?? { resourceKey, storage: getMediaConfig().storage },
    );
  }

  private async createAsset(context: MediaRequestContext, input: ConfirmInput) {
    const { folderId, resourceKey, filename, batchId } = input;
    requireFolderRight(context, folderId, "write");
    const storage = getMediaConfig().storage;
    const metadata = await GetFileMetadata(resourceKey, storage);
    const { image, mimetype } = await answerRefusal(async () => {
      await assertUploadAccepted(context, folderId, filename, metadata);
      const image = await readImage(resourceKey, metadata);
      const mimetype = checkedStoredType(
        fieldBindingOf(context, folderId),
        filename,
        metadata.mimetype,
        image,
      );
      return { image, mimetype };
    });
    const promoted = await PromoteFile(resourceKey, storage);
    await this.uploadModel.forgetKey(resourceKey);
    const assetId = await insertStoredAsset(context.assetModel, {
      folderId,
      mediaRevision: randomUUID(),
      json_retiredFiles: "[]",
      name: filename,
      mimetype,
      size: metadata.size,
      storageKey: promoted.resourceKey,
      storage,
      width: image.width,
      height: image.height,
      visibility: "inherit",
      createdBy: context.user._id,
    });
    const asset = await context.assetModel.get(assetId);
    assert(
      asset,
      HTTP_BAD_REQUEST,
      "$dms_media.refusals.asset_creation_failed",
    );
    await this.record(
      context,
      {
        kind: "asset.upload",
        targetName: asset.name,
        folderId,
        assetId,
        size: asset.size,
        details: batchId ? { batchId } : undefined,
      },
      { assets: [asset], foldersById: context.foldersById, source: "upload" },
    );
    return { asset: buildAssetDto(context, asset) };
  }
}

interface ConfirmInput {
  folderId: string;
  resourceKey: string;
  filename: string;
  batchId?: string;
}
