import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCoverage } from "../../formal/coverage.mjs";
import RECORDED from "./coverage-record.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = "packages/dms-media/src";

/** The code AssetFiles.tla describes, as `file#function` (a method counts as a function). */
const COVERED = {
  [`${SRC}/asset-lifecycle.ts`]: [
    "retiredFiles",
    "updateAssetMedia",
    "acknowledgeFile",
    "cleanupAssetFiles",
    "deleteMediaAsset",
  ],
  [`${SRC}/derivatives.ts`]: [
    "uploadStorageBytes",
    "generateDerivative",
    "commitDerivative",
    "partitionDerivatives",
    "ensureDerivative",
  ],
  [`${SRC}/transform.ts`]: [
    "renderAssetTransform",
    "commitTransform",
    "originalPatch",
    "applyImageTransform",
    "revertImageTransform",
  ],
  [`${SRC}/crons/sweep-derivatives.ts`]: ["sweepAssetDerivatives"],
  [`${SRC}/routes/media/storage-keys.ts`]: [
    "parseDerivatives",
    "collectAssetStorageKeys",
  ],
  [`${SRC}/db/models/mediaAssets.model.ts`]: [
    "compareMedia",
    "deleteCleanedAsset",
  ],
  [`${SRC}/routes/media/transform.ts`]: ["transform", "revert"],
  [`${SRC}/services/transform.ts`]: [
    "requireEditableAsset",
    "transformInPlace",
  ],
  [`${SRC}/services/files.ts`]: [
    "requireReadableAsset",
    "removeAsset",
    "applyAssetRemoval",
  ],
  [`${SRC}/services/folders.ts`]: ["deleteFolderAssets", "deleteFolderTree"],
};

export const { staleFunctions, writeRecord } = createCoverage({
  dir: HERE,
  covered: COVERED,
  recorded: RECORDED,
});
