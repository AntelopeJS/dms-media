import type {
  DataNodeType,
  JsonObject,
} from "@antelopejs/interface-dms-automation";
import { z } from "zod";
import { EDITABLE_IMAGE_MIMETYPES } from "../../constants";
import { ASSET_TYPE_GROUPS, resolveTypeGroup } from "../../library/type-groups";
import { parseInput } from "../actions/support";
import { withFieldLabels } from "../labels";

const input = z.object({ mimetype: z.string().trim().min(1).max(255) });

export const typeGroupData: DataNodeType<JsonObject> = {
  id: "media.type-group",
  category: "media",
  name: "$dms_media.automation.type_group.name",
  description: "$dms_media.automation.type_group.description",
  icon: "i-ph-shapes",
  inputSchema: withFieldLabels({
    type: "object",
    properties: { mimetype: { type: "string", maxLength: 255 } },
    required: ["mimetype"],
  }),
  outputSchema: {
    type: "object",
    properties: {
      group: { type: "string", enum: [...ASSET_TYPE_GROUPS] },
      isImage: {
        type: "boolean",
        description: "$dms_media.automation.type_group.outputs.is_image",
      },
      isEditable: {
        type: "boolean",
        description: "$dms_media.automation.type_group.outputs.is_editable",
      },
    },
  },
  evaluate(value) {
    const mimetype = parseInput(
      "media.type-group",
      input,
      value,
    ).mimetype.toLowerCase();
    return {
      group: resolveTypeGroup(mimetype),
      isImage: mimetype.startsWith("image/"),
      isEditable: EDITABLE_IMAGE_MIMETYPES.has(mimetype),
    };
  },
};
