import type {
  DataNodeType,
  JsonObject,
} from "@antelopejs/interface-dms-automation";
import { z } from "zod";
import { TRAILING_SLASHES } from "../../library/links";
import { parseInput } from "../actions/support";
import { withFieldLabels } from "../labels";

export const originField = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .transform((value) => (value ?? "").replace(TRAILING_SLASHES, ""));

const input = z.object({
  assetId: z.string().trim().min(1).max(64),
  name: z.string().min(1).max(255),
  preset: z.string().trim().max(64).optional(),
  origin: originField,
});

export const ORIGIN_INPUT = {
  type: "string",
  maxLength: 2048,
  description: "$dms_media.automation.delivery_url.fields.origin",
};

export const deliveryUrlData: DataNodeType<JsonObject> = {
  id: "media.delivery-url",
  category: "media",
  name: "$dms_media.automation.delivery_url.name",
  description: "$dms_media.automation.delivery_url.description",
  icon: "i-ph-link-simple",
  inputSchema: withFieldLabels({
    type: "object",
    properties: {
      assetId: { type: "string", maxLength: 64 },
      name: {
        type: "string",
        maxLength: 255,
        description: "$dms_media.automation.delivery_url.fields.name",
      },
      preset: {
        type: "string",
        maxLength: 64,
        description: "$dms_media.automation.delivery_url.fields.preset",
      },
      origin: ORIGIN_INPUT,
    },
    required: ["assetId", "name"],
  }),
  outputSchema: {
    type: "object",
    properties: {
      path: { type: "string" },
      url: {
        type: "string",
        description: "$dms_media.automation.delivery_url.outputs.url",
      },
    },
  },
  evaluate(value) {
    const { assetId, name, preset, origin } = parseInput(
      "media.delivery-url",
      input,
      value,
    );
    const segments = [assetId, preset, encodeURIComponent(name)];
    const path = `/media/${segments.filter(Boolean).join("/")}`;
    return { path, url: `${origin}${path}` };
  },
};
