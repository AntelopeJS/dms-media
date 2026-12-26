/** Right granted by an ACL entry. Rights imply weaker ones: `manage ⇒ write ⇒ read`. */
export type AclRight = "read" | "write" | "manage";

/** What an ACL entry grants its rights to: holders of a permission, or members of a role. */
export type AclSubjectKind = "permission" | "role";

/** Who an ACL entry grants its rights to. */
export interface AclSubject {
  kind: AclSubjectKind;
  /** Permission id, such as `articles.page`, or role id, as `kind` says. */
  id: string;
}

/** One entry of a media folder ACL. */
export interface AclEntry {
  subject: AclSubject;
  /** Rights granted on the folder, at least one. */
  rights: AclRight[];
}
