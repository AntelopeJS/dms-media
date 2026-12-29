import { CustomComponent } from "@antelopejs/interface-dms/base/custom";
import {
  GetPermissionId,
  PageController,
  pagesCategory,
  RegisterPage,
} from "@antelopejs/interface-dms/page";
import { RegisterAssetBinding } from "@antelopejs/interface-dms-media";
import type { AxiosInstance } from "axios";
import { assert, expect } from "chai";
import { z } from "zod";
import { readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import { leaveLibraryAsFound } from "../helpers/library-scope";
import { memberHolding, probeRights } from "../helpers/member-rights";
import { ensureOwnerSession } from "../helpers/owner";

const HTTP_OK = 200;
const NO_RIGHTS = { read: false, write: false };
const READ_ONLY = { read: true, write: false };
const PREFIX = "journeys.bindings";

const boundFolderBody = z.object({ folder: z.object({ id: z.string() }) });

@RegisterPage()
class FieldsPage extends PageController("journeys-bindings-fields", {
  displayName: "Journeys fields",
  icon: "i-ph-images",
  category: pagesCategory,
}) {
  static content = CustomComponent("dms-media-journeys-fields");
}

function register(config: Parameters<typeof RegisterAssetBinding>[0]): string {
  RegisterAssetBinding(config);
  return config.id;
}

let owner: AxiosInstance;

async function boundFolderId(bindingId: string): Promise<string> {
  const answer = await owner.get(`/api/media/bindings/${bindingId}/folder`);
  expect(answer.status, bindingId).to.equal(HTTP_OK);
  return readBody(answer, boundFolderBody).folder.id;
}

describe("[integration] media bindings journeys — empty acl and write opt-out precedence", () => {
  leaveLibraryAsFound();

  before(async function () {
    this.timeout(60_000);
    owner = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  it("acl-precedence-follows-the-documented-order: empty acl replaces mapping and page, and write [] turns off the write fallback", async function () {
    this.timeout(30_000);
    const fieldsPermission = GetPermissionId(FieldsPage);
    assert.isDefined(fieldsPermission, "fields page permission");
    const empty = await boundFolderId(
      register({
        id: `${PREFIX}.empty`,
        acl: [],
        permissionMapping: { read: ["journeys.reader"] },
        permissionsFromPage: FieldsPage,
      }),
    );
    const noWrite = await boundFolderId(
      register({
        id: `${PREFIX}.nowrite`,
        permissionMapping: { write: [] },
        permissionsFromPage: FieldsPage,
      }),
    );
    const pageUser = await memberHolding("JourneysPageUser", [
      fieldsPermission,
    ]);
    const reader = await memberHolding("JourneysReader", ["journeys.reader"]);

    expect(
      await probeRights(reader.client, empty),
      "acl [] replaces the read mapping",
    ).to.deep.equal(NO_RIGHTS);
    expect(
      await probeRights(pageUser.client, empty),
      "acl [] replaces the page",
    ).to.deep.equal(NO_RIGHTS);
    expect(
      await probeRights(pageUser.client, noWrite),
      "write [] turns the write fallback off; read falls back to the page",
    ).to.deep.equal(READ_ONLY);
  });
});
