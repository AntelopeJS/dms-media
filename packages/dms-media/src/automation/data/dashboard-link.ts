import type {
  DataNodeType,
  JsonObject,
} from "@antelopejs/interface-dms-automation";
import { z } from "zod";
import { fileLink, folderLink } from "../../library/links";
import { ORIGIN_INPUT, originField, parseData } from "./delivery-url";
import { withFieldLabels } from "../labels";

const optionalId = z
  .string()
  .trim()
  .max(64)
  .optional()
  .transform((value) => value || undefined);

const input = z
  .object({ assetId: optionalId, folderId: optionalId, origin: originField })
  .refine(
    (value) => value.assetId !== undefined || value.folderId !== undefined,
    { message: "give a file, a folder or both" },
  );

export const dashboardLinkData: DataNodeType<JsonObject> = {
  id: "media.dashboard-link",
  category: "media",
  name: "$dms_media.automation.dashboard_link.name",
  description: "$dms_media.automation.dashboard_link.description",
  icon: "i-ph-arrow-square-out",
  inputSchema: withFieldLabels({
    type: "object",
    properties: {
      assetId: { type: "string", maxLength: 64 },
      folderId: { type: "string", maxLength: 64 },
      origin: {
        ...ORIGIN_INPUT,
        description: "$dms_media.automation.dashboard_link.fields.origin",
      },
    },
  }),
  outputSchema: {
    type: "object",
    properties: {
      fileUrl: {
        type: "string",
        description: "$dms_media.automation.dashboard_link.outputs.file_url",
      },
      folderUrl: {
        type: "string",
        description: "$dms_media.automation.dashboard_link.outputs.folder_url",
      },
    },
  },
  evaluate(value) {
    const { assetId, folderId, origin } = parseData(
      "media.dashboard-link",
      input,
      value,
    );
    return {
      fileUrl: assetId ? `${origin}${fileLink(assetId)}` : "",
      folderUrl: folderId ? `${origin}${folderLink(folderId)}` : "",
    };
  },
};
