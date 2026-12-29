import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCoverage } from "../../formal/coverage.mjs";
import RECORDED from "./coverage-record.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = "packages/dms-media/src";

/** The code DeclaredRows.tla describes, as `file#function` (a method counts as a function). */
const COVERED = {
  [`${SRC}/declared/folders.ts`]: [
    "createFolder",
    "applyFolderDeclaration",
    "ensureDeclaredFolder",
  ],
  [`${SRC}/declared/assets.ts`]: [
    "createAsset",
    "applyAssetDeclaration",
    "importDeclaredAsset",
  ],
  [`${SRC}/services/add-file.ts`]: ["insertAsset", "storeNewFile"],
  [`${SRC}/declared/records.ts`]: ["declaredId", "rememberDeclaration"],
  [`${SRC}/bindings.ts`]: [
    "bindingFolderId",
    "insertOnce",
    "ensureBindingFolder",
    "provisionTenant",
    "ensureTenantBindings",
  ],
  [`${SRC}/fixed-id.ts`]: ["fixedId"],
  [`${SRC}/services/folders.ts`]: ["hasSiblingNamed", "findSiblingNamed"],
};

export const { staleFunctions, writeRecord } = createCoverage({
  dir: HERE,
  covered: COVERED,
  recorded: RECORDED,
});
