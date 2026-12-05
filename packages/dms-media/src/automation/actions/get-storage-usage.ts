import { z } from "zod";
import { ASSET_TYPE_GROUPS } from "../../library/type-groups";
import { readStorageUsage, usedPercent } from "../../services/listing";
import {
  objectSchema,
  readAction,
  TENANT_INPUT,
  tenantIdField,
} from "./support";

export const getStorageUsageAction = readAction({
  id: "media.get-storage-usage",
  name: "$dms_media.automation.get_storage_usage.name",
  description: "$dms_media.automation.get_storage_usage.description",
  icon: "i-ph-hard-drives",
  inputSchema: objectSchema({ tenantId: TENANT_INPUT }),
  outputSchema: objectSchema({
    usedBytes: {
      type: "number",
      description: "$dms_media.automation.get_storage_usage.outputs.used_bytes",
    },
    fileCount: {
      type: "number",
      description: "$dms_media.automation.get_storage_usage.outputs.file_count",
    },
    quotaBytes: {
      type: ["number", "null"],
      description:
        "$dms_media.automation.get_storage_usage.outputs.quota_bytes",
    },
    percent: {
      type: ["number", "null"],
      description: "$dms_media.automation.get_storage_usage.outputs.percent",
    },
    remainingBytes: { type: ["number", "null"] },
    byType: {
      type: "array",
      items: {
        type: "object",
        properties: {
          group: { type: "string", enum: [...ASSET_TYPE_GROUPS] },
          files: { type: "number" },
          bytes: { type: "number" },
        },
      },
    },
  }),
  input: z.object({ tenantId: tenantIdField }),
  async read(context) {
    const usage = await readStorageUsage(context);
    const quota = usage.quotaBytes;
    return {
      ...usage,
      percent: quota ? usedPercent(usage.usedBytes, quota) : null,
      remainingBytes: quota ? Math.max(quota - usage.usedBytes, 0) : null,
    };
  },
});
