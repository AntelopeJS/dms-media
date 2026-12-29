import { z } from "zod";
import {
  applyAssetVisibility,
  planAssetVisibility,
  type VisibilityPlan,
} from "../../services/files";
import {
  ASSET_ID_INPUT,
  assetIdField,
  FOLDER_VISIBILITIES,
  objectSchema,
  requireFile,
  TENANT_INPUT,
  tenantIdField,
  writeAction,
} from "./support";

const ASSET_VISIBILITIES = ["inherit", "private", "public"] as const;

const input = z.object({
  tenantId: tenantIdField,
  assetId: assetIdField,
  visibility: z.enum(ASSET_VISIBILITIES),
});

function outputOf(plan: VisibilityPlan) {
  return {
    assetId: plan.asset._id,
    visibility: plan.visibility,
    previousVisibility: plan.asset.visibility,
    effectiveVisibility: plan.effective,
    previousEffectiveVisibility: plan.previousEffective,
    changed: plan.changed,
  };
}

export const setFileVisibilityAction = writeAction({
  id: "media.set-file-visibility",
  name: "$dms_media.automation.set_file_visibility.name",
  description: "$dms_media.automation.set_file_visibility.description",
  icon: "i-ph-eye",
  inputSchema: objectSchema(
    {
      tenantId: TENANT_INPUT,
      assetId: ASSET_ID_INPUT,
      visibility: { type: "string", enum: [...ASSET_VISIBILITIES] },
    },
    ["assetId", "visibility"],
  ),
  outputSchema: objectSchema({
    assetId: { type: "string" },
    visibility: { type: "string", enum: [...ASSET_VISIBILITIES] },
    previousVisibility: { type: "string", enum: [...ASSET_VISIBILITIES] },
    effectiveVisibility: { type: "string", enum: [...FOLDER_VISIBILITIES] },
    previousEffectiveVisibility: {
      type: "string",
      enum: [...FOLDER_VISIBILITIES],
    },
    changed: {
      type: "boolean",
      description: "$dms_media.automation.set_file_visibility.outputs.changed",
    },
  }),
  input,
  async plan(context, { assetId, visibility }) {
    const asset = await requireFile(context, assetId);
    return planAssetVisibility(context, asset, visibility);
  },
  async apply(context, plan) {
    if (plan.changed) await applyAssetVisibility(context, plan);
    return outputOf(plan);
  },
  simulate: outputOf,
  skipped: (plan) =>
    `visibility of file ${plan.asset._id} set to ${plan.visibility}`,
});
