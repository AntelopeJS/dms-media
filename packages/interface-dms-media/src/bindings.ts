import type { ControllerClass } from "@antelopejs/interface-api";
import type { AclEntry } from "./acl";
import { internal } from "./internal";

/**
 * Permission ids granted `read` and `write` on a bound folder. A role must
 * grant the permission explicitly: a page a member opens only through
 * `memberAccess` or `publicAccess` gives no folder right.
 */
export interface AssetPermissionMapping {
  /** Permissions granted `read`. Absent falls back to `permissionsFromPage`; `[]` grants none. */
  read?: string[];
  /** Permissions granted `write`, which includes `read`. Absent falls back to `permissionsFromPage`; `[]` grants none. */
  write?: string[];
}

/** What the asset field bound to a folder accepts, as declared on `AssetType`. */
export interface AssetBindingField {
  /** Whether the field holds several assets. */
  multiple?: boolean;
  /** Most assets a `multiple` field holds. */
  max?: number;
  /** Types the field accepts. The server refuses any other type in the bound folder and its subfolders. */
  mimetypes?: string[];
}

/**
 * A media folder linked to an asset field. The implementer provisions it under
 * the private `Content` root of each tenant, keyed by `id`, with an ACL
 * derived from the mapping below. The folder is locked: the library refuses to
 * rename, move or delete it, and its ACL always comes from the binding.
 */
export interface AssetBindingConfig {
  /** Stable, namespaced id, such as `articles.cover`. Registering the same id again replaces the first registration. */
  id: string;
  /** Name given to the folder when it is created, the `id` by default. A folder that exists keeps its name. */
  folderName?: string;
  /** Permissions granted on the folder. Each right set here wins over `permissionsFromPage`. */
  permissionMapping?: AssetPermissionMapping;
  /**
   * Page controller whose effective permission becomes the default read and
   * write mapping of the linked folder. Resolved lazily at provisioning time,
   * so the binding can reference the page class it is declared in. Explicit
   * `permissionMapping` entries take precedence per right: an explicit empty
   * array opts that right out of the page-derived fallback entirely.
   */
  permissionsFromPage?: ControllerClass;
  /** The folder's whole ACL. When set, `[]` included, it replaces every entry derived from the two options above. */
  acl?: AclEntry[];
  /**
   * Lets the linked folder hold subfolders, such as one per record: owners
   * create them in the library, and backend code with `EnsureMediaFolder`
   * and `parent: { binding }`. The linked folder itself stays locked. Its
   * subfolders inherit its ACL unless given their own, and accept only the
   * types its field accepts. Defaults to false.
   */
  subfolders?: boolean;
  /** Filled by `AssetType`: what the field accepts, shown next to the folder. */
  field?: AssetBindingField;
}

/**
 * Declares a folder binding. The registration belongs to the calling module:
 * it is released when that module is destroyed and replayed to every new
 * generation of the implementer.
 *
 * Returns at once, before any folder exists. The implementer provisions a
 * tenant the first time that tenant's folders are read after a registration
 * changes: it creates the missing folder, or gives the existing one the
 * current ACL. A provisioning error surfaces in that later read.
 */
export function RegisterAssetBinding(config: AssetBindingConfig): void {
  internal.RegisterAssetBinding.register(config.id, config);
}

/** Withdraws a folder binding. Folders already provisioned stay in place. */
export function UnregisterAssetBinding(id: string): void {
  internal.RegisterAssetBinding.unregister(id);
}
