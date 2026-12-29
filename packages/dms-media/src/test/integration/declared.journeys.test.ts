import { GetModel } from "@antelopejs/interface-database-decorators";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import {
  EnsureMediaFolder,
  ImportMediaAsset,
  type MediaFolderDeclaration,
  RegisterAssetBinding,
} from "@antelopejs/interface-dms-media";
import type { AxiosInstance } from "axios";
import { assert, expect } from "chai";
import { z } from "zod";
import { MediaFolderModel } from "../../db";
import { ONE_PIXEL_PNG, PNG_MIMETYPE } from "../helpers/assets";
import { failureOf } from "../helpers/automation";
import { readBody } from "../helpers/bodies";
import { fetchFolderNodes } from "../helpers/folders";
import { authorizedClient } from "../helpers/http";
import { leaveLibraryAsFound } from "../helpers/library-scope";
import { ensureOwnerSession } from "../helpers/owner";

const HTTP_OK = 200;
const COVER_BINDING = "declared-journeys.cover";

const entriesBody = z.object({
  items: z.array(
    z.object({
      title: z.string(),
      params: z.record(z.string(), z.unknown()),
    }),
  ),
});

let client: AxiosInstance;

function folders() {
  return GetModel(MediaFolderModel, DEFAULT_TENANT_ID);
}

async function reasonOf(
  promise: Promise<unknown>,
  kind: "folder" | "file",
  key: string,
): Promise<string> {
  const prefix = `Media ${kind} '${key}': `;
  const message = await failureOf(promise);
  assert.isTrue(message.startsWith(prefix), message);
  return message.slice(prefix.length);
}

function declareFolder(declaration: Omit<MediaFolderDeclaration, "tenantId">) {
  return EnsureMediaFolder({ tenantId: DEFAULT_TENANT_ID, ...declaration });
}

function describeWrittenOnce(): void {
  describe("a-declaration-is-written-once", () => {
    it("a-declaration-is-written-once: records the System's upload and folder in the history and folders activity filter", async () => {
      const key = "declared-journeys.once";
      await declareFolder({ key, name: "Procédures" });
      const asset = await ImportMediaAsset({
        tenantId: DEFAULT_TENANT_ID,
        key: `${key}.file`,
        folder: { key },
        name: "Plan été.png",
        mimetype: PNG_MIMETYPE,
        source: { bytes: ONE_PIXEL_PNG },
      });
      const history = readBody(
        await client.get(`/api/media/assets/${asset.id}/history`),
        entriesBody,
      ).items;
      expect(history[0]?.title).to.equal("$dms_media.activity.asset_upload");
      expect(history[0]?.params.actor).to.equal("System");
      const activity = await client.get("/api/media/activity", {
        params: { type: "folders" },
      });
      expect(activity.status).to.equal(HTTP_OK);
      const created = JSON.stringify(readBody(activity, entriesBody).items);
      expect(created, "the folder creation is in the activity").to.contain(
        "Procédures",
      );
      expect(created, "attributed to System").to.contain("System");
    });
  });
}

function describePlacements(): void {
  describe("parents-bindings-visibility-and-acl", () => {
    it("parents-bindings-visibility-and-acl: places a folder under a declared parent named by { key }", async () => {
      const key = "declared-journeys.tree";
      const root = await declareFolder({ key, name: "Root placements" });
      const byKey = await declareFolder({
        key: `${key}.b`,
        name: "B",
        parent: { key },
        visibility: "public",
      });
      const nodes = await fetchFolderNodes(client);
      const rowOf = (id: string) => nodes.find((node) => node.id === id);
      expect(rowOf(byKey.id)?.parentId, "a parent as { key }").to.equal(
        root.id,
      );
      expect((await folders().get(byKey.id))?.visibility).to.equal("public");
    });
  });
}

function describeFolderBindings(): void {
  describe("folder-declarations-follow-the-dashboards-rules", () => {
    it("folder-declarations-follow-the-dashboards-rules: names the binding a folder is declared under when it is unregistered or takes no subfolders", async () => {
      const refusal = (key: string, binding: string) =>
        reasonOf(
          declareFolder({ key, name: key, parent: { binding } }),
          "folder",
          key,
        );
      expect(
        await refusal(
          "declared-journeys.nob",
          "declared-journeys.unregistered",
        ),
      ).to.equal(
        "no folder is bound to 'declared-journeys.unregistered': register the binding with AssetType or RegisterAssetBinding first",
      );
      expect(await refusal("declared-journeys.locked", COVER_BINDING)).to.equal(
        `the folder linked to '${COVER_BINDING}' cannot hold subfolders: register its binding with subfolders: true`,
      );
      const names = (await folders().getAll()).map((folder) => folder.name);
      expect(names).to.not.include("declared-journeys.nob");
      expect(names).to.not.include("declared-journeys.locked");
    });
  });
}

describe("[integration] media declared content — the HTTP journeys of the declared feature", () => {
  leaveLibraryAsFound();

  before(async function () {
    this.timeout(40_000);
    RegisterAssetBinding({
      id: COVER_BINDING,
      folderName: "Declared journeys covers",
      field: { mimetypes: ["image/*"] },
    });
    client = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  describeWrittenOnce();
  describePlacements();
  describeFolderBindings();
});
