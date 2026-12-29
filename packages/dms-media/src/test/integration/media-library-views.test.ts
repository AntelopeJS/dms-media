import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import { z } from "zod";
import { MediaAssetModel } from "../../db";
import { uploadAsset } from "../helpers/assets";
import { readBody } from "../helpers/bodies";
import { authorizedClient } from "../helpers/http";
import { createFolder } from "../helpers/media-api";
import { ensureOwnerSession } from "../helpers/owner";
import { solidPng } from "../helpers/png";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const DAY_MS = 24 * 60 * 60 * 1000;
const TEXT_MIMETYPE = "text/plain";

const assetsBody = z.object({
  assets: z.array(
    z.object({ id: z.string(), name: z.string(), size: z.number() }),
  ),
});
const foldersBody = z.object({
  folders: z.array(z.object({ id: z.string() })),
});

let library: AxiosInstance;

/** The names a listing, search or view answers, in the order it answers them. */
async function namesOf(
  path: string,
  params: Record<string, string | number> = {},
): Promise<string[]> {
  const response = await library.get(path, { params });
  expect(response.status, path).to.equal(HTTP_OK);
  return readBody(response, assetsBody).assets.map((asset) => asset.name);
}

const treeViewsBody = z.object({
  folders: z.array(z.object({ id: z.string(), starred: z.boolean() })),
  views: z.object({ starred: z.number(), missingAlt: z.number() }),
});

async function treeViews() {
  return readBody(await library.get("/api/media/tree"), treeViewsBody);
}

function describeSmartViews(): void {
  describe("smart views gather files across folders", () => {
    it("lists each view's files, counts them in the tree, and treats a blank alt text as missing", async () => {
      const parent = await createFolder(library, "Smart views");
      try {
        const before = await treeViews();
        const one = await createFolder(library, "One", parent);
        const two = await createFolder(library, "Two", parent);
        const inner = await createFolder(library, "Inner", one);
        const upload = async (folder: string, name: string, size: number) =>
          uploadAsset(
            library,
            folder,
            name,
            "image/png",
            await solidPng(size, size),
          );
        await upload(inner, "nested.png", 6);
        const small = await upload(one, "small.png", 4);
        const big = await upload(two, "big.png", 300);
        const doc = await uploadAsset(
          library,
          two,
          "doc.txt",
          TEXT_MIMETYPE,
          Buffer.from("x"),
        );
        const blank = await upload(one, "blank.png", 5);
        await library.post(`/api/media/assets/${small.id}/update`, {
          alt: "Petit",
        });
        await library.post(`/api/media/assets/${blank.id}/update`, {
          alt: "   ",
        });
        await library.post("/api/media/favorites", {
          kind: "asset",
          targetId: doc.id,
          starred: true,
        });
        await library.post("/api/media/favorites", {
          kind: "folder",
          targetId: two,
          starred: true,
        });
        await library.post(`/api/media/assets/${big.id}/visibility`, {
          visibility: "public",
        });
        const view = (name: string, scope = parent) =>
          namesOf(`/api/media/views/${name}`, { folderId: scope });
        expect(await view("recent")).to.deep.equal([
          "blank.png",
          "doc.txt",
          "big.png",
          "small.png",
          "nested.png",
        ]);
        expect((await view("largest"))[0]).to.equal("big.png");
        expect(await view("public")).to.deep.equal(["big.png"]);
        expect(await view("missing-alt")).to.have.members([
          "big.png",
          "blank.png",
          "nested.png",
        ]);
        expect(await view("largest", one)).to.have.members([
          "blank.png",
          "nested.png",
          "small.png",
        ]);
        expect(await view("missing-alt", one)).to.have.members([
          "blank.png",
          "nested.png",
        ]);
        const stored = await library.get(`/api/media/assets/${blank.id}`);
        expect(stored.data.asset.alt).to.equal("   ");
        const starred = await library.get("/api/media/views/starred");
        const starredIds = readBody(starred, assetsBody).assets.map(
          (asset) => asset.id,
        );
        expect(starredIds).to.include(doc.id);
        expect(starredIds).to.not.include(big.id);
        expect(
          readBody(starred, foldersBody).folders.map((folder) => folder.id),
        ).to.include(two);
        const after = await treeViews();
        expect(after.views.starred - before.views.starred).to.equal(2);
        expect(after.views.missingAlt - before.views.missingAlt).to.equal(3);
        expect(
          after.folders.find((folder) => folder.id === two)?.starred,
        ).to.equal(true);
      } finally {
        await library.delete(`/api/media/folders/${parent}`);
      }
    });
  });
}

function describeListingDefaultsAndBounds(): void {
  describe("listing default order and limit bound", () => {
    it("defaults to name order and rejects a limit above 500", async () => {
      const folder = await createFolder(library, "Listing defaults");
      try {
        for (const name of ["c-wide.png", "a-tall.png", "b-square.png"]) {
          await uploadAsset(
            library,
            folder,
            name,
            "image/png",
            await solidPng(20, 20),
          );
        }
        expect(
          await namesOf(`/api/media/folders/${folder}/assets`, {
            type: "image",
          }),
        ).to.deep.equal(["a-tall.png", "b-square.png", "c-wide.png"]);
        const tooMany = await library.get(
          `/api/media/folders/${folder}/assets`,
          { params: { limit: 501 } },
        );
        expect(tooMany.status).to.equal(HTTP_BAD_REQUEST);
      } finally {
        await library.delete(`/api/media/folders/${folder}`);
      }
    });
  });
}

const MODIFIED_FILES = [
  { name: "d3.png", days: 3 },
  { name: "d10.png", days: 10 },
  { name: "d40.png", days: 40 },
  { name: "d400.png", days: 400 },
];

function byName(names: string[]): string[] {
  return [...names].sort((left, right) => left.localeCompare(right));
}

function describeModifiedWindows(): void {
  describe("the modified filter keeps its window", () => {
    it("keeps the files changed in the last 7 days, the last 30 days or since 1 January, and every file for any date", async () => {
      const folder = await createFolder(library, "Modified windows");
      try {
        const model = GetModel(MediaAssetModel, DEFAULT_TENANT_ID);
        const now = Date.now();
        for (const file of MODIFIED_FILES) {
          const uploaded = await uploadAsset(
            library,
            folder,
            file.name,
            "image/png",
            await solidPng(6, 6),
          );
          await model.table
            .get(uploaded.id)
            .update({ updatedAt: new Date(now - file.days * DAY_MS) })
            .run();
        }
        const january = new Date(new Date(now).getFullYear(), 0, 1).getTime();
        const inYear = MODIFIED_FILES.filter(
          (file) => now - file.days * DAY_MS >= january,
        ).map((file) => file.name);
        const window = async (modified: string) =>
          byName(
            await namesOf(`/api/media/folders/${folder}/assets`, {
              modified,
              limit: 50,
            }),
          );
        expect(await window("7d")).to.deep.equal(["d3.png"]);
        expect(await window("30d")).to.deep.equal(["d10.png", "d3.png"]);
        expect(await window("year")).to.deep.equal(byName(inYear));
        expect(await window("any")).to.deep.equal(
          byName(MODIFIED_FILES.map((file) => file.name)),
        );
      } finally {
        await library.delete(`/api/media/folders/${folder}`);
      }
    });
  });
}

describe("[integration] media library views — smart views, facets and modified windows", () => {
  before(async function () {
    this.timeout(30_000);
    library = authorizedClient((await ensureOwnerSession()).accessToken);
  });

  describeSmartViews();
  describeListingDefaultsAndBounds();
  describeModifiedWindows();
});
