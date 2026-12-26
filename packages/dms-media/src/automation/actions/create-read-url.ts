import { z } from "zod";
import { getMediaConfig, MIN_READ_URL_TTL_SECONDS } from "../../config";
import { resolveEffectiveVisibility } from "../../routes/media/dto";
import { createFileReadUrl } from "../../services/reads";
import {
  ASSET_ID_INPUT,
  assetIdField,
  objectSchema,
  readAction,
  requireFile,
  TENANT_INPUT,
  tenantIdField,
} from "./support";

const input = z
  .object({
    tenantId: tenantIdField,
    assetId: assetIdField,
    preset: z
      .string()
      .trim()
      .max(64)
      .optional()
      .transform((value) => value || undefined),
    expiresInSeconds: z.number().int().min(MIN_READ_URL_TTL_SECONDS).optional(),
  })
  .superRefine((value, ctx) => {
    const ceiling = getMediaConfig().readUrlMaxTtlSeconds;
    if (
      value.expiresInSeconds !== undefined &&
      value.expiresInSeconds > ceiling
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresInSeconds"],
        message: `at most ${ceiling} seconds`,
      });
  });

/** The module's private-link lifetime, held under the automation ceiling. */
function defaultLifetime(): number {
  const config = getMediaConfig();
  return Math.min(config.privateLinkSeconds, config.readUrlMaxTtlSeconds);
}

export const createReadUrlAction = readAction({
  id: "media.create-read-url",
  name: "$dms_media.automation.create_read_url.name",
  description: "$dms_media.automation.create_read_url.description",
  icon: "i-ph-link",
  inputSchema: objectSchema(
    {
      tenantId: TENANT_INPUT,
      assetId: ASSET_ID_INPUT,
      preset: {
        type: "string",
        maxLength: 64,
        description: "$dms_media.automation.create_read_url.fields.preset",
      },
      expiresInSeconds: {
        type: "integer",
        minimum: MIN_READ_URL_TTL_SECONDS,
        description:
          "$dms_media.automation.create_read_url.fields.expires_in_seconds",
      },
    },
    ["assetId"],
  ),
  outputSchema: objectSchema({
    url: {
      type: "string",
      description: "$dms_media.automation.create_read_url.outputs.url",
    },
    expiresAt: {
      type: ["string", "null"],
      description: "$dms_media.automation.create_read_url.outputs.expires_at",
    },
    name: { type: "string" },
    mimetype: { type: "string" },
    size: { type: "number" },
    effectiveVisibility: { type: "string", enum: ["private", "public"] },
  }),
  input,
  async read(context, value) {
    const asset = await requireFile(context, value.assetId);
    const link = await createFileReadUrl(
      context,
      asset,
      value.preset,
      value.expiresInSeconds ?? defaultLifetime(),
    );
    return {
      url: link.url,
      expiresAt: link.expiresAt ? new Date(link.expiresAt).toISOString() : null,
      name: asset.name,
      mimetype: asset.mimetype,
      size: asset.size,
      effectiveVisibility: resolveEffectiveVisibility(
        asset,
        context.foldersById.get(asset.folderId),
      ),
    };
  },
});
