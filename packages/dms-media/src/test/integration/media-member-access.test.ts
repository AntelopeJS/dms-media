import { randomUUID } from "node:crypto";
import {
  GetPermissionId,
  PageController,
  pagesCategory,
  RegisterPage,
} from "@antelopejs/interface-dms/page";
import { CustomComponent } from "@antelopejs/interface-dms/base/custom";
import {
  GetPermissions,
  type PermissionTree,
} from "@antelopejs/interface-dms/permissions";
import type { AxiosInstance } from "axios";
import { assert, expect } from "chai";
import { RegisterAssetBinding } from "@antelopejs/interface-dms-media";
import { MEDIA_PAGE_PERMISSION } from "../../pages/files";
import { type UploadedAsset, uploadTextAsset } from "../helpers/assets";
import { fileOf, memberHolding, uploadPng } from "../helpers/member-rights";
import { createdBody, readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import {
  createRole,
  type MemberSession,
  registerMember,
} from "../helpers/members";
import { ensureOwnerSession } from "../helpers/owner";
import { fetchTree, findByName } from "../helpers/permissions-world";
import { presign } from "../helpers/uploads";

const HTTP_OK = 200;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const SETUP_TIMEOUT_MS = 120_000;

const BINDING_ID = "member-access.gallery";
const LINKED_FOLDER_NAME = "Member access gallery";
const SHELF_FOLDER_NAME = "Member access shelf";
const CONTENT_ROOT_NAME = "Content";
const WRITE_BINDING_ID = "member-access.write-only";
const WRITE_FOLDER_NAME = "Member access write mapping";
const WRITE_PERMISSION = "member-access.write";
const LANDSCAPE = { width: 20, height: 10 };
const ROTATE_QUARTER_TURN = 90;

@RegisterPage()
class MemberAccessProbePage extends PageController("member-access-probe", {
  displayName: "Member access probe",
  description: "Probe page whose members reach a linked folder",
  icon: "i-ph-images",
  category: pagesCategory,
}) {
  static content = CustomComponent("dms-media-member-access-probe");
}

interface MemberAccessWorld {
  owner: AxiosInstance;
  pageMember: MemberSession;
  modulePageMember: MemberSession;
  linkedFolderId: string;
  shelfFolderId: string;
  ownerAsset: UploadedAsset;
  writeFolderId: string;
}

function collectPermissionIds(tree: Record<string, PermissionTree>): string[] {
  return Object.values(tree).flatMap((node) => [
    ...(node.data ? [node.data.id] : []),
    ...collectPermissionIds(node.children),
  ]);
}

async function createOwnerSubfolder(
  owner: AxiosInstance,
  parentId: string,
): Promise<string> {
  const created = await owner.post("/api/media/folders", {
    name: `Lot ${randomUUID()}`,
    parentId,
  });
  expect(created.status, "owner creates a subfolder").to.equal(HTTP_OK);
  return readBody(created, createdBody).id;
}

async function buildWorld(): Promise<MemberAccessWorld> {
  const session = await ensureOwnerSession();
  const owner = authorizedClient(session.accessToken);
  const pagePermission = GetPermissionId(MemberAccessProbePage);
  assert.isDefined(pagePermission, "probe page permission");
  const [pageRole, modulePageRole] = await Promise.all([
    createRole("member-access-page", [pagePermission]),
    createRole("member-access-module-page", [MEDIA_PAGE_PERMISSION]),
  ]);
  const shelf = await owner.post("/api/media/folders", {
    name: SHELF_FOLDER_NAME,
  });
  expect(shelf.status, "create shelf").to.equal(HTTP_OK);
  const linked = findByName(await fetchTree(owner), LINKED_FOLDER_NAME);
  assert.isDefined(linked, "provisioned linked folder");
  const linkedFolderId = linked.id;
  const writeLinked = findByName(await fetchTree(owner), WRITE_FOLDER_NAME);
  assert.isDefined(writeLinked, "provisioned write-mapping folder");
  return {
    owner,
    pageMember: await registerMember("PageMember", [pageRole]),
    modulePageMember: await registerMember("ModulePageMember", [
      modulePageRole,
    ]),
    linkedFolderId,
    shelfFolderId: readBody(shelf, createdBody).id,
    ownerAsset: await uploadTextAsset(owner, linkedFolderId, "owner-file.txt"),
    writeFolderId: writeLinked.id,
  };
}

function writeMappingTests(world: () => MemberAccessWorld): void {
  it("lets a write-mapping member upload and rename files but not create or rename subfolders", async () => {
    const writer = await memberHolding("MappingWriter", [WRITE_PERMISSION]);
    const uploaded = await uploadTextAsset(
      writer.client,
      world().writeFolderId,
      "mapped.txt",
    );
    const renamed = await writer.client.post(
      `/api/media/assets/${uploaded.id}/update`,
      { name: "mapped renamed.txt" },
    );
    expect(renamed.status).to.equal(HTTP_OK);
    const created = await writer.client.post("/api/media/folders", {
      name: "Mapped subfolder",
      parentId: world().writeFolderId,
    });
    expect(created.status).to.equal(HTTP_FORBIDDEN);
    const subfolder = await createOwnerSubfolder(
      world().owner,
      world().writeFolderId,
    );
    const folderRename = await writer.client.post(
      `/api/media/folders/${subfolder}/rename`,
      { name: "Renamed by a writer" },
    );
    expect(folderRename.status).to.equal(HTTP_FORBIDDEN);
  });
}

function pageMemberFileTests(world: () => MemberAccessWorld): void {
  it("lets a page member rename, describe, rotate, move and delete a file the owner uploaded", async () => {
    const client = world().pageMember.client;
    const subfolder = await createOwnerSubfolder(
      world().owner,
      world().linkedFolderId,
    );
    const file = await uploadPng(
      world().owner,
      world().linkedFolderId,
      "owner-image.png",
      LANDSCAPE,
    );
    const other = await uploadPng(
      world().owner,
      world().linkedFolderId,
      "owner-other.png",
      LANDSCAPE,
    );
    const renamed = await client.post(`/api/media/assets/${file.id}/update`, {
      name: "renamed.png",
      alt: "Described by a member",
    });
    const rotated = await client.post(
      `/api/media/assets/${file.id}/transform`,
      { rotate: ROTATE_QUARTER_TURN },
    );
    const moved = await client.post(`/api/media/assets/${file.id}/move`, {
      folderId: subfolder,
    });
    const removed = await client.delete(`/api/media/assets/${other.id}`);
    expect([renamed.status, rotated.status, moved.status]).to.deep.equal([
      HTTP_OK,
      HTTP_OK,
      HTTP_OK,
    ]);
    const asset = await fileOf(world().owner, file.id);
    expect(asset).to.include({
      name: "renamed.png",
      alt: "Described by a member",
      width: LANDSCAPE.height,
      height: LANDSCAPE.width,
      folderId: subfolder,
    });
    expect(removed.status).to.equal(HTTP_OK);
    const gone = await world().owner.get(`/api/media/assets/${other.id}`);
    expect(gone.status).to.equal(HTTP_NOT_FOUND);
  });

  it("keeps folder structure with the owner, even where the binding allows subfolders", async () => {
    const client = world().pageMember.client;
    const created = await client.post("/api/media/folders", {
      name: "Member subfolder",
      parentId: world().linkedFolderId,
    });
    expect(created.status).to.equal(HTTP_FORBIDDEN);
    const subfolder = await createOwnerSubfolder(
      world().owner,
      world().linkedFolderId,
    );
    const renamed = await client.post(
      `/api/media/folders/${subfolder}/rename`,
      { name: "Renamed by a member" },
    );
    expect(renamed.status).to.equal(HTTP_FORBIDDEN);
  });
}

describe("[integration] media member access — roles, root ACL and linked folders", () => {
  let world: MemberAccessWorld;

  before(async function () {
    this.timeout(SETUP_TIMEOUT_MS);
    RegisterAssetBinding({
      id: BINDING_ID,
      folderName: LINKED_FOLDER_NAME,
      permissionsFromPage: MemberAccessProbePage,
      subfolders: true,
    });
    RegisterAssetBinding({
      id: WRITE_BINDING_ID,
      folderName: WRITE_FOLDER_NAME,
      permissionMapping: { write: [WRITE_PERMISSION] },
      subfolders: true,
    });
    world = await buildWorld();
  });

  after(async () => {
    await world.owner.delete(`/api/media/folders/${world.shelfFolderId}`);
  });

  describe("roles editor", () => {
    it("offers no media permission and no hidden dependency on the All files page", async () => {
      const permissionIds = collectPermissionIds(await GetPermissions());
      const probePermission = GetPermissionId(MemberAccessProbePage);
      assert.isDefined(probePermission, "probe page permission");
      expect(permissionIds).to.include(probePermission);
      expect(permissionIds).to.not.include(MEDIA_PAGE_PERMISSION);
    });
  });

  describe("library root", () => {
    it("opens nothing to a role holding the All files page", async () => {
      const tree = await fetchTree(world.modulePageMember.client);
      expect(tree.folders).to.deep.equal([]);
      expect(tree.root).to.include({ write: false, manage: false });
      expect(tree.isOwner).to.equal(false);
      const listing = await world.modulePageMember.client.get(
        `/api/media/folders/${world.shelfFolderId}/assets`,
      );
      expect(listing.status).to.equal(HTTP_NOT_FOUND);
      const presigned = await presign(
        world.modulePageMember.client,
        world.shelfFolderId,
        "probe.txt",
        "text/plain",
      );
      expect(presigned.status).to.equal(HTTP_NOT_FOUND);
      const created = await world.modulePageMember.client.post(
        "/api/media/folders",
        { name: "Member attempt" },
      );
      expect(created.status).to.equal(HTTP_FORBIDDEN);
    });
  });

  describe("linked folder of a write mapping", () => {
    writeMappingTests(() => world);
  });

  describe("linked folders of a project page", () => {
    it("shows a page member the linked folder only", async () => {
      const tree = await fetchTree(world.pageMember.client);
      const linked = findByName(tree, LINKED_FOLDER_NAME);
      expect(linked?.rights).to.deep.equal({
        read: true,
        write: true,
        manage: false,
      });
      expect(findByName(tree, CONTENT_ROOT_NAME)?.shell).to.equal(true);
      expect(findByName(tree, SHELF_FOLDER_NAME)).to.equal(undefined);
      expect(tree.root).to.include({ write: false, manage: false });
    });

    it("answers the folder of a binding without the tree, and nothing for an unknown one", async () => {
      const bound = await world.pageMember.client.get(
        `/api/media/bindings/${BINDING_ID}/folder`,
      );
      expect(bound.status).to.equal(HTTP_OK);
      expect(bound.data.folder.id).to.equal(world.linkedFolderId);
      expect(bound.data.folder.rights.write).to.equal(true);
      expect(bound.data.maxUploadBytes).to.be.a("number");
      const unknown = await world.pageMember.client.get(
        "/api/media/bindings/member-access.unknown/folder",
      );
      expect(unknown.status).to.equal(HTTP_OK);
      expect(unknown.data.folder).to.equal(null);
    });

    it("lets a page member upload, describe and remove files of the linked folder", async () => {
      const client = world.pageMember.client;
      const uploaded = await uploadTextAsset(
        client,
        world.linkedFolderId,
        "member-file.txt",
      );
      const described = await client.post(
        `/api/media/assets/${world.ownerAsset.id}/update`,
        { alt: "Described by a page member" },
      );
      expect(described.status).to.equal(HTTP_OK);
      const removed = await client.delete(`/api/media/assets/${uploaded.id}`);
      expect(removed.status).to.equal(HTTP_OK);
    });

    describe("any file of the linked folder", () => {
      pageMemberFileTests(() => world);
    });
  });
});
