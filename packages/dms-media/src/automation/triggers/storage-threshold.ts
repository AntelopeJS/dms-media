import type { MediaEventKind } from "../../library/events";
import { channelTrigger, TriggerChannel } from "../channel";
import type { CommonFields } from "../recorded";

const DEFAULT_THRESHOLD_PERCENT = 90;

export interface StorageThresholdConfig {
  tenantId?: string;
  percent?: number;
}

export type StorageThresholdPayload = CommonFields & {
  percent: number;
  thresholdBytes: number;
  usedBytes: number;
  quotaBytes: number;
  usedPercent: number;
  triggeringKind: MediaEventKind;
};

/** The threshold a subscription watches. */
export function thresholdPercentOf(config: StorageThresholdConfig): number {
  return config.percent ?? DEFAULT_THRESHOLD_PERCENT;
}

export const storageThresholdChannel = new TriggerChannel<
  StorageThresholdConfig,
  StorageThresholdPayload
>(
  "media.storage-threshold",
  (config, event) => thresholdPercentOf(config) === event.payload.percent,
  "delivered",
);

export const storageThresholdTrigger = channelTrigger(storageThresholdChannel, {
  name: "$dms_media.automation.storage_threshold.name",
  description: "$dms_media.automation.storage_threshold.description",
  icon: "i-ph-hard-drives",
  configProperties: {
    percent: {
      type: "integer",
      minimum: 1,
      maximum: 100,
      default: DEFAULT_THRESHOLD_PERCENT,
      description: "$dms_media.automation.storage_threshold.fields.percent",
    },
  },
  outputProperties: {
    percent: {
      type: "number",
      description: "$dms_media.automation.storage_threshold.outputs.percent",
    },
    thresholdBytes: { type: "number" },
    usedBytes: {
      type: "number",
      description: "$dms_media.automation.storage_threshold.outputs.used_bytes",
    },
    quotaBytes: {
      type: "number",
      description:
        "$dms_media.automation.storage_threshold.outputs.quota_bytes",
    },
    usedPercent: {
      type: "number",
      description:
        "$dms_media.automation.storage_threshold.outputs.used_percent",
    },
    triggeringKind: {
      type: "string",
      enum: ["asset.upload", "asset.transform"],
    },
  },
});
