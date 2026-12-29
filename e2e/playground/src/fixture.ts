import { createHash, randomUUID } from "node:crypto";
import { Controller, JSONBody, Post } from "@antelopejs/interface-api";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import { GetPermissionId } from "@antelopejs/interface-dms/page";
import { RoleModel, UserInviteModel } from "@antelopejs/interface-dms/db";
import {
  EnsureMediaFolder,
  type MediaDeclarationResult,
  RegisterAssetBinding,
} from "@antelopejs/interface-dms-media";
import { z } from "zod";
import { FieldsPage } from "./pages";

const INVITE_LIFETIME_MS = 3_600_000;

const rightSchema = z.enum(["read", "write", "manage"]);
const aclSchema = z.array(
  z.object({
    subject: z.object({ kind: z.enum(["permission", "role"]), id: z.string() }),
    rights: z.array(rightSchema),
  }),
);
const targetSchema = z.union([
  z.object({ key: z.string() }),
  z.object({ binding: z.string() }),
]);

const memberSchema = z.object({
  name: z.string(),
  permissions: z.array(z.string()),
  language: z.string().default("en"),
});

const folderSchema = z.object({
  tenantId: z.unknown(),
  key: z.string(),
  name: z.string(),
  parent: z.union([z.string(), targetSchema]).optional(),
  acl: aclSchema.optional(),
});

const bindingSchema = z.object({
  id: z.string(),
  folderName: z.string().optional(),
  permissionMapping: z
    .object({
      read: z.array(z.string()).optional(),
      write: z.array(z.string()).optional(),
    })
    .optional(),
  permissionsFromPage: z.literal("fields").optional(),
  acl: aclSchema.optional(),
  subfolders: z.boolean().optional(),
});

/** What a trusted backend call answered: its result, or the message it rejected with. */
type Outcome =
  | { ok: true; result: MediaDeclarationResult }
  | { ok: false; error: string };

/**
 * A role's permissions as a journey names them: `page:fields` stands for the
 * page's own id and its form block's, as the roles editor grants a page.
 */
function permissionsOf(name: string): string[] {
  if (name === "page:fields")
    return [
      GetPermissionId(FieldsPage),
      GetPermissionId(FieldsPage.content),
    ].flatMap((id) => id ?? []);
  return [name];
}

/** The ids of the permissions a role holds, with every id its grants sit under, as the DMS roles editor stores them. */
function withAncestors(permissions: string[]): string[] {
  return [
    ...new Set(
      permissions.flatMap((id) => {
        const segments = id.split(".");
        return segments.map((_, index) =>
          segments.slice(0, index + 1).join("."),
        );
      }),
    ),
  ];
}

/** `tenantId` as sent: a string as it is, any other value as the empty string a careless caller sends. */
const tenantSchema = z.string().catch("");

async function outcome(
  call: () => Promise<MediaDeclarationResult>,
): Promise<Outcome> {
  try {
    return { ok: true, result: await call() };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Trusted backend calls a journey cannot make over HTTP: members with a role,
 * folder declarations and runtime bindings. Only the e2e playground serves them.
 */
export class VerifyFixtureController extends Controller("/e2e-media") {
  @Post("/member")
  async member(@JSONBody() body: unknown) {
    const { name, permissions, language } = memberSchema.parse(body);
    const [roleId] = await GetModel(RoleModel, DEFAULT_TENANT_ID).insert({
      name: `${name} ${randomUUID()}`,
      permissions: withAncestors(permissions.flatMap(permissionsOf)),
    });
    const token = randomUUID();
    const email = `${name.toLowerCase()}-${randomUUID()}@verify.local`;
    await GetModel(UserInviteModel, DEFAULT_TENANT_ID).insert({
      email,
      roles_ids: roleId === undefined ? [] : [roleId],
      language,
      token: createHash("sha256").update(token).digest("hex"),
      asTenantOwner: false,
      expiresAt: new Date(Date.now() + INVITE_LIFETIME_MS),
    });
    return { email, token, roleId };
  }

  @Post("/folder")
  folder(@JSONBody() body: unknown) {
    const { tenantId, ...declaration } = folderSchema.parse(body);
    return outcome(() =>
      EnsureMediaFolder({
        ...declaration,
        tenantId: tenantSchema.parse(tenantId),
      }),
    );
  }

  @Post("/binding")
  register(@JSONBody() body: unknown) {
    const { permissionsFromPage, ...config } = bindingSchema.parse(body);
    RegisterAssetBinding({
      ...config,
      permissionsFromPage:
        permissionsFromPage === undefined ? undefined : FieldsPage,
    });
    return { ok: true };
  }
}
