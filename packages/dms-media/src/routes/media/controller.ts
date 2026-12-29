import {
  Context,
  Controller,
  type RequestContext,
} from "@antelopejs/interface-api";
import { GetApiBaseUrl } from "@antelopejs/interface-dms/api-base-url";
import { RoleModel, TenantMemberModel } from "@antelopejs/interface-dms/db";
import { AuthTenantMember } from "@antelopejs/interface-dms/guards";
import { TenantScopedModel } from "@antelopejs/interface-dms/tenant-scoped-model";
import type { User } from "@antelopejs/interface-dms/auth/db";
import { getMediaConfig } from "../../config";
import { MediaAssetModel, MediaFolderModel } from "../../db";
import {
  type MediaEventFacts,
  type MediaEventInput,
  recordMediaEvent,
} from "../../library/events";
import { TRAILING_SLASHES } from "../../library/links";
import { type MediaRequestContext, resolveMediaContext } from "./context";

/**
 * The module's `publicBaseUrl`, else the DMS `apiBaseUrl`; empty when neither
 * is configured, so links stay relative to the API.
 */
export function resolvePublicOrigin(
  configured: string | undefined,
  apiBaseUrl: string | undefined,
): string {
  return (configured || apiBaseUrl || "").replace(TRAILING_SLASHES, "");
}

/** The origin `/media` links start with: the module's `publicBaseUrl`, else the DMS `apiBaseUrl`. */
export async function publicMediaOrigin(): Promise<string> {
  return resolvePublicOrigin(
    getMediaConfig().publicBaseUrl,
    await GetApiBaseUrl(),
  );
}

/**
 * Base of every `/api/media` controller: the tenant-scoped models and the
 * authenticated member a request resolves its folder access from.
 */
export class MediaApiController extends Controller("/api/media") {
  @Context()
  declare ctx: RequestContext;

  @TenantScopedModel(MediaFolderModel)
  declare folderModel: MediaFolderModel;

  @TenantScopedModel(MediaAssetModel)
  declare assetModel: MediaAssetModel;

  @TenantScopedModel(RoleModel)
  declare roleModel: RoleModel;

  @TenantScopedModel(TenantMemberModel)
  declare memberModel: TenantMemberModel;

  @AuthTenantMember()
  declare user: User;

  /**
   * The origin copied links start with: the API's, which serves `/media`
   * to any browser (the dashboard's origin only relays non-HTML requests
   * there). The module's `publicBaseUrl` wins over the DMS `apiBaseUrl`.
   */
  protected publicOrigin(): Promise<string> {
    return publicMediaOrigin();
  }

  protected resolveContext(): Promise<MediaRequestContext> {
    return resolveMediaContext(this);
  }

  /** Adds an entry to the library activity on behalf of the caller. */
  protected async record(
    context: MediaRequestContext,
    input: MediaEventInput,
    facts?: MediaEventFacts,
  ): Promise<void> {
    await recordMediaEvent(context, input, facts);
  }

  /** The query string as plain values, for schema parsing. */
  protected readQuery(): Record<string, string> {
    return Object.fromEntries(this.ctx.url.searchParams);
  }
}
