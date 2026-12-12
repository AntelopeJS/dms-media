import type { Table } from "@antelopejs/interface-database-decorators";
import {
  MEDIA_ASSETS_TABLE_NAME,
  MEDIA_DECLARATIONS_TABLE_NAME,
  MEDIA_EVENTS_TABLE_NAME,
  MEDIA_FAVORITES_TABLE_NAME,
  MEDIA_FOLDERS_TABLE_NAME,
  MEDIA_QUOTA_ALERTS_TABLE_NAME,
  MEDIA_UPLOADS_TABLE_NAME,
  MediaAsset,
  MediaDeclaration,
  MediaEvent,
  MediaFavorite,
  MediaFolder,
  MediaQuotaAlert,
  MediaUpload,
} from "./tables";

/** Every table class dms-media registers with `@RegisterTable`, by table name. */
export const MEDIA_TABLES = {
  [MEDIA_ASSETS_TABLE_NAME]: MediaAsset,
  [MEDIA_DECLARATIONS_TABLE_NAME]: MediaDeclaration,
  [MEDIA_EVENTS_TABLE_NAME]: MediaEvent,
  [MEDIA_FAVORITES_TABLE_NAME]: MediaFavorite,
  [MEDIA_FOLDERS_TABLE_NAME]: MediaFolder,
  [MEDIA_QUOTA_ALERTS_TABLE_NAME]: MediaQuotaAlert,
  [MEDIA_UPLOADS_TABLE_NAME]: MediaUpload,
} as const satisfies Record<string, typeof Table>;
