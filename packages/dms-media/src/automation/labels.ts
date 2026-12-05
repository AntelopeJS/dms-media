import type { JsonSchema } from "@antelopejs/interface-dms-automation";

const LABEL_PREFIX = "$dms_media.automation.labels.";

/** The `$dms_media.automation.labels.*` key that labels a field, `folderId` under `folder_id`. */
export function fieldLabelKey(field: string): string {
  return `${LABEL_PREFIX}${field.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase()}`;
}

/**
 * An object schema whose fields the builder labels in the dashboard's
 * language: each property without a title gets its label key.
 */
export function withFieldLabels(schema: JsonSchema): JsonSchema {
  const { properties } = schema;
  if (!properties) return schema;
  return {
    ...schema,
    properties: Object.fromEntries(
      Object.entries(properties).map(([field, property]) => [
        field,
        { title: fieldLabelKey(field), ...property },
      ]),
    ),
  };
}
