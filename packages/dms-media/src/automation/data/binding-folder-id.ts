import type {
  DataNodeType,
  JsonObject,
} from "@antelopejs/interface-dms-automation";
import { z } from "zod";
import { bindingFolderId } from "../../bindings";
import { tenantIdField } from "../actions/support";
import { parseData } from "./delivery-url";
import { withFieldLabels } from "../labels";

const input = z.object({
  tenantId: tenantIdField,
  binding: z.string().trim().min(1).max(255),
});

export const bindingFolderIdData: DataNodeType<JsonObject> = {
  id: "media.binding-folder-id",
  category: "media",
  name: "$dms_media.automation.binding_folder_id.name",
  description: "$dms_media.automation.binding_folder_id.description",
  icon: "i-ph-folder-user",
  inputSchema: withFieldLabels({
    type: "object",
    properties: {
      tenantId: {
        type: "string",
        maxLength: 255,
        description: "$dms_media.automation.fields.tenant_id",
      },
      binding: {
        type: "string",
        maxLength: 255,
        description: "$dms_media.automation.binding_folder_id.fields.binding",
      },
    },
    required: ["binding"],
  }),
  outputSchema: {
    type: "object",
    properties: { folderId: { type: "string" } },
  },
  evaluate(value) {
    const { tenantId, binding } = parseData(
      "media.binding-folder-id",
      input,
      value,
    );
    return { folderId: bindingFolderId(tenantId, binding) };
  },
};
