import type { AclEntry } from "@antelopejs/interface-dms-media";
import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { authorizedClient } from "../helpers/http";
import { leaveLibraryAsFound } from "../helpers/library-scope";
import { createFolder } from "../helpers/media-api";
import {
  aclFolder,
  isAllowed,
  isRefused,
  memberHolding,
  probeRights,
  uploadPng,
} from "../helpers/member-rights";
import { withMediaConfig } from "../helpers/media-config";
import { createRole, registerMember } from "../helpers/members";
import { ensureOwnerSession } from "../helpers/owner";

const HTTP_OK = 200;
const HTTP_FORBIDDEN = 403;
const SETUP_TIMEOUT_MS = 120_000;
const SMALL_PNG = { width: 4, height: 4 };

type Rights = "none" | "read" | "write";

const OBSERVED_RIGHTS: Record<Rights, { read: boolean; write: boolean }> = {
  none: { read: false, write: false },
  read: { read: true, write: false },
  write: { read: true, write: true },
};

let owner: AxiosInstance;

async function expectRights(
  client: AxiosInstance,
  folderId: string,
  wanted: Rights,
  label: string,
): Promise<void> {
  expect(await probeRights(client, folderId), label).to.deep.equal(
    OBSERVED_RIGHTS[wanted],
  );
}

async function ownedRoot(name: string, parentId?: string): Promise<string> {
  return createFolder(owner, name, parentId);
}

async function removeRoots(rootIds: string[]): Promise<void> {
  for (const rootId of rootIds) {
    await owner.delete(`/api/media/folders/${rootId}`);
  }
}

function folderInheritance(): void {
  describe("a-folder-without-an-acl-takes-its-parents", () => {
    const roots: string[] = [];

    after(async () => {
      await removeRoots(roots);
    });

    it("a-folder-without-an-acl-takes-its-parents: a rootAcl entry reaches every folder below a root without an ACL, and a folder with its own ACL keeps it", async () => {
      const parent = await aclFolder(owner, "Inherit parent", "access.parent", [
        "read",
      ]);
      const plain = await ownedRoot("Inherit plain");
      const plainChild = await ownedRoot("Plain child", plain);
      const plainGrandchild = await ownedRoot("Plain grandchild", plainChild);
      roots.push(parent, plain);
      const { client } = await memberHolding("Inheritor", [
        "access.parent",
        "access.root",
      ]);
      const rootAcl: AclEntry[] = [
        {
          subject: { kind: "permission", id: "access.root" },
          rights: ["write"],
        },
      ];
      await withMediaConfig({ rootAcl }, async () => {
        await expectRights(
          client,
          plain,
          "write",
          "a rootAcl entry reaches a root folder without an ACL",
        );
        await expectRights(
          client,
          plainChild,
          "write",
          "and its subfolder, which sets no ACL either",
        );
        await expectRights(
          client,
          plainGrandchild,
          "write",
          "and the subfolder below that",
        );
        await expectRights(
          client,
          parent,
          "read",
          "a folder with its own ACL keeps it",
        );
      });
    });
  });
}

function visibilityIsTheOwners(): void {
  describe("only-the-owner-changes-visibility", () => {
    const roots: string[] = [];

    after(async () => {
      await removeRoots(roots);
    });

    it("only-the-owner-changes-visibility: a member managing both folders cannot move a single private file into a public folder", async () => {
      const permission = "access.vis";
      const privateA = await aclFolder(owner, "Vis A", permission, ["manage"]);
      const publicC = await aclFolder(owner, "Vis C", permission, ["manage"]);
      roots.push(privateA, publicC);
      const publish = await owner.post(
        `/api/media/folders/${publicC}/visibility`,
        { visibility: "public" },
      );
      expect(publish.status, "the owner publishes C").to.equal(HTTP_OK);
      const file = await uploadPng(owner, privateA, "m.png", SMALL_PNG);
      const { client } = await memberHolding("Manager", [permission]);
      const toPublic = await client.post(`/api/media/assets/${file.id}/move`, {
        folderId: publicC,
      });
      expect(toPublic.status, "a move that makes it public").to.equal(
        HTTP_FORBIDDEN,
      );
    });
  });
}

function roleSubjects(): void {
  describe("a-role-subject-grants-its-holders", () => {
    const roots: string[] = [];

    after(async () => {
      await removeRoots(roots);
    });

    it("a-role-subject-grants-its-holders: a rootAcl role entry grants its rights to the holders of that role", async () => {
      const folder = await ownedRoot("Roles");
      roots.push(folder);
      const roleId = await createRole("access-roleholder-role", [
        "unrelated.page",
      ]);
      const holder = await registerMember("RoleHolder", [roleId]);
      expect(roleId, "the role has an id").to.not.equal("");
      const rootAcl: AclEntry[] = [
        { subject: { kind: "role", id: roleId }, rights: ["read"] },
      ];
      await withMediaConfig({ rootAcl }, async () => {
        await expectRights(
          holder.client,
          folder,
          "read",
          "the member holding the role",
        );
      });
    });
  });
}

function readRoutes(): void {
  describe("every-route-needs-its-documented-right", () => {
    const roots: string[] = [];

    after(async () => {
      await removeRoots(roots);
    });

    it("every-route-needs-its-documented-right: GET /assets/:id and /read-url are refused without the read right and answered with it", async () => {
      const other = await aclFolder(
        owner,
        "Reads other",
        "access.reads.other",
        ["read"],
      );
      const readFolder = await aclFolder(owner, "Reads read", "access.reads", [
        "read",
      ]);
      roots.push(other, readFolder);
      const inOther = await uploadPng(owner, other, "n.png", SMALL_PNG);
      const inRead = await uploadPng(owner, readFolder, "r.png", SMALL_PNG);
      const { client } = await memberHolding("Reader", ["access.reads"]);
      for (const suffix of ["", "/read-url"]) {
        const below = await client.get(
          `/api/media/assets/${inOther.id}${suffix}`,
        );
        const at = await client.get(`/api/media/assets/${inRead.id}${suffix}`);
        expect(
          isRefused(below),
          `GET ${suffix} below read: ${below.status}`,
        ).to.equal(true);
        expect(isAllowed(at), `GET ${suffix} at read: ${at.status}`).to.equal(
          true,
        );
      }
    });
  });
}

describe("[integration] access journeys — member rights, inheritance, role subjects and read routes", () => {
  leaveLibraryAsFound();

  before(async function () {
    this.timeout(SETUP_TIMEOUT_MS);
    owner = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  folderInheritance();
  visibilityIsTheOwners();
  roleSubjects();
  readRoutes();
});
