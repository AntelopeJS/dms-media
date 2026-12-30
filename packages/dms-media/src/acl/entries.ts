import { Logging } from "@antelopejs/interface-core/logging";
import type { AclEntry } from "@antelopejs/interface-dms-media";
import { z } from "zod";
import type { MediaFolder } from "../db/tables";

export const aclSubjectKindSchema = z.enum(["permission", "role"]);
export const aclRightSchema = z.enum(["read", "write", "manage"]);

const storedAclSchema = z.array(
  z.object({
    subject: z.object({ kind: aclSubjectKindSchema, id: z.string() }),
    rights: z.array(aclRightSchema),
  }),
);

/**
 * Fails closed: an unreadable stored ACL grants nothing instead of inheriting.
 * A stored ACL that is not JSON, not an array, or holds an entry that is not
 * an ACL entry is logged, then read as empty.
 */
export function parseFolderAcl(folder: MediaFolder): AclEntry[] | undefined {
  if (!folder.json_acl) return undefined;
  try {
    const parsed = storedAclSchema.safeParse(JSON.parse(folder.json_acl));
    if (parsed.success) return parsed.data;
  } catch {}
  Logging.Warn(
    `Media folder '${folder._id}' has an unreadable ACL; treating it as empty.`,
  );
  return [];
}

export function serializeAcl(
  entries: AclEntry[] | undefined,
): string | undefined {
  if (!entries) return undefined;
  return JSON.stringify(entries);
}
