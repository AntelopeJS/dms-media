import type { AclEntry } from "./acl";
import { internal } from "./internal";

/** Who may open the files directly in a folder without a session: `public` serves them to anyone. */
export type MediaFolderVisibility = "private" | "public";

/**
 * A folder the calling project ships as code. It is keyed by `key`: declaring
 * the same key again never creates a second folder.
 */
export interface MediaFolderDeclaration {
  /**
   * Stable key chosen by the caller and namespaced, such as `helio.procedures`.
   * Trimmed, 1 to 255 characters, unique among the folders declared in a tenant.
   */
  key: string;
  /**
   * Folder name, at most 255 characters, without `/ \ < > : " | ? *` or
   * control characters. Unique among its siblings, ignoring case and Unicode
   * form.
   */
  name: string;
  /**
   * Where the folder goes: another declared folder, by its key (or `{ key }`),
   * or the folder linked to an asset field (`{ binding }`) when that binding
   * allows `subfolders`. Absent places the folder at the library root. The
   * parent must be declared first and not deleted since.
   */
  parent?: string | MediaFolderTarget;
  /** Defaults to `private`. */
  visibility?: MediaFolderVisibility;
  /** The folder's own ACL; absent inherits the parent's, or the runtime's `rootAcl` at the root. */
  acl?: AclEntry[];
  /** Explicit existing workspace; required and nonblank. Does not establish authorization or provisioning completion. */
  tenantId: string;
}

/** A folder declared with `EnsureMediaFolder`, by its key. */
export interface DeclaredFolderTarget {
  /** The `key` the folder was declared with, in the same tenant. */
  key: string;
}

/** The folder bound to an asset field, by the binding id given to `AssetType` or `RegisterAssetBinding`. */
export interface BoundFolderTarget {
  /** The binding's `id`. Its folder is provisioned first when it does not exist yet. */
  binding: string;
}

/** A folder named by a declaration: a declared one, or the one bound to an asset field. */
export type MediaFolderTarget = DeclaredFolderTarget | BoundFolderTarget;

/** File content held in memory. */
export interface MediaBytesSource {
  /** The whole file. */
  bytes: Uint8Array;
}

/** File content read from a path on the backend's file system. */
export interface MediaFileSource {
  /** Path the backend process can read. */
  filePath: string;
}

/**
 * File content produced on demand, such as a generated image: the media
 * module calls `load` only when it creates the file.
 */
export interface MediaLazySource {
  /** Returns the whole file. */
  load: () => Uint8Array | Promise<Uint8Array>;
}

/** Where a declared file's bytes come from. Read only when the file is created; 1 byte to 500 MiB. */
export type MediaAssetSource =
  | MediaBytesSource
  | MediaFileSource
  | MediaLazySource;

/**
 * A file the calling project ships as code. It is keyed by `key`: importing
 * the same key again never uploads a second copy.
 */
export interface MediaAssetDeclaration {
  /**
   * Stable key chosen by the caller and namespaced, such as `helio.procedures.safety`.
   * Trimmed, 1 to 255 characters, unique among the files declared in a tenant.
   */
  key: string;
  /** Folder the file goes into, declared first or bound to an asset field. */
  folder: MediaFolderTarget;
  /** File name shown in the library, extension included: at most 255 characters, without `/`, `\` or control characters. */
  name: string;
  /**
   * Type of the file. The library's type policy and the bound field must accept
   * it. A raster image of at most 32 MiB must decode, and is stored with the
   * type of its decoded format.
   */
  mimetype: string;
  source: MediaAssetSource;
  /** Alt text, at most 255 characters. */
  alt?: string;
  /** Explicit existing workspace; required and nonblank. Does not establish authorization or provisioning completion. */
  tenantId: string;
}

/**
 * What a declaration did. Declared content is written once, when the tenant
 * is provisioned:
 * - `created`: the folder or file was not declared yet, and was created;
 * - `kept`: it was declared before, and was left as it is.
 */
export type MediaDeclarationStatus = "created" | "kept";

/** What a declaration did, and the folder or file it did it to. */
export interface MediaDeclarationResult {
  status: MediaDeclarationStatus;
  /** Library id of the folder or file the key created. An `AssetType` value can store a file's. */
  id: string;
}

/**
 * Creates a folder of the media library from backend code, once per key and
 * tenant. Call it from `Hook.TENANT_BEING_PROVISIONED`: the folder is written
 * when the tenant is created and belongs to its members from then on, so a
 * later declaration of the same key leaves it as it is. Declare parents before
 * children and await each call.
 *
 * Rejects a refused declaration with an error that names the key and the
 * reason, such as `Media folder 'helio.procedures': a folder named
 * 'Procedures' already exists there`.
 *
 * Requires an explicit, nonblank tenantId, validated before database or storage
 * effects. Trusted backend callers must authorize the tenant themselves.
 */
export function EnsureMediaFolder(
  declaration: MediaFolderDeclaration,
): Promise<MediaDeclarationResult> {
  return internal.EnsureMediaFolder(declaration);
}

/**
 * Adds a file to the media library from backend code, once per key and
 * tenant: the media module writes the bytes to its file storage, computes the
 * image dimensions and records the upload in the library activity. Call it
 * from `Hook.TENANT_BEING_PROVISIONED`, like `EnsureMediaFolder`: a later
 * declaration of the same key leaves the file as it is, without reading the
 * source. Rejects like `EnsureMediaFolder`, and also for a file the library's
 * upload checks refuse: its type, its image decoding or the storage quota.
 *
 * Requires an explicit, nonblank tenantId before reading the source or writing.
 * It does not authorize the tenant.
 */
export function ImportMediaAsset(
  declaration: MediaAssetDeclaration,
): Promise<MediaDeclarationResult> {
  return internal.ImportMediaAsset(declaration);
}
