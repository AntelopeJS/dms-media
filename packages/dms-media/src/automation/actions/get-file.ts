import { z } from "zod";
import { buildDeliveryPath } from "../../routes/media/dto";
import { describeFile } from "../../services/reads";
import { FILE_SUMMARY_PROPERTIES, fileSummary } from "./file-summary";
import {
  ASSET_ID_INPUT,
  assetIdField,
  objectSchema,
  readAction,
  requireFile,
  TENANT_INPUT,
  tenantIdField,
} from "./support";

export const getFileAction = readAction({
  id: "media.get-file",
  name: "$dms_media.automation.get_file.name",
  description: "$dms_media.automation.get_file.description",
  icon: "i-ph-file-magnifying-glass",
  inputSchema: objectSchema(
    { tenantId: TENANT_INPUT, assetId: ASSET_ID_INPUT },
    ["assetId"],
  ),
  outputSchema: objectSchema({
    ...FILE_SUMMARY_PROPERTIES,
    storedSize: {
      type: "number",
      description: "$dms_media.automation.get_file.outputs.stored_size",
    },
    isEdited: {
      type: "boolean",
      description: "$dms_media.automation.get_file.outputs.is_edited",
    },
    folderName: { type: "string" },
    folderPath: {
      type: "string",
      description: "$dms_media.automation.outputs.folder_path",
    },
    binding: {
      type: ["string", "null"],
      description: "$dms_media.automation.get_file.outputs.binding",
    },
    uploaderId: { type: "string" },
    uploaderName: {
      type: ["string", "null"],
      description: "$dms_media.automation.get_file.outputs.uploader_name",
    },
    deliveryUrl: {
      type: "string",
      description: "$dms_media.automation.get_file.outputs.delivery_url",
    },
    dashboardUrl: {
      type: "string",
      description: "$dms_media.automation.get_file.outputs.dashboard_url",
    },
  }),
  input: z.object({ tenantId: tenantIdField, assetId: assetIdField }),
  async read(context, { assetId }) {
    const asset = await requireFile(context, assetId);
    const described = await describeFile(
      context,
      asset,
      buildDeliveryPath(asset),
    );
    return {
      ...fileSummary(context, asset),
      storedSize: asset.size + (asset.originalSize ?? 0),
      isEdited: Boolean(asset.originalKey),
      folderName: described.folder.name,
      folderPath: described.folderPath,
      binding: described.binding,
      uploaderId: asset.createdBy,
      uploaderName: described.uploaderName,
      deliveryUrl: described.deliveryUrl,
      dashboardUrl: described.dashboardUrl,
    };
  },
});
