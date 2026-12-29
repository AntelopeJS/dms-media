import { randomUUID } from "node:crypto";
import { FileExists, WriteFile } from "@antelopejs/interface-file-storage";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import type { AxiosInstance, AxiosResponse } from "axios";
import { expect } from "chai";
import { authorizedClient, createClient } from "../helpers/http";
import { createFolder } from "../helpers/media-api";
import { confirm, stage } from "../helpers/uploads";
import { ensureOwnerSession } from "../helpers/owner";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;

function anonymousAttempts(anonymous: AxiosInstance): Promise<AxiosResponse>[] {
  return [
    anonymous.get("/api/media/tree"),
    anonymous.get("/api/media/folders"),
    anonymous.get("/api/media/assets"),
    anonymous.get("/api/media/assets/search?q=x"),
    anonymous.get("/api/media/search?q=x"),
    anonymous.get("/api/media/assets/any"),
    anonymous.get("/api/media/assets/any/read-url"),
    anonymous.post("/api/media/assets/any/update", { alt: "x" }),
    anonymous.post("/api/media/assets/any/move", { folderId: "any" }),
    anonymous.post("/api/media/assets/any/visibility", {
      visibility: "public",
    }),
    anonymous.post("/api/media/assets/any/transform", { rotate: 90 }),
    anonymous.post("/api/media/assets/any/revert"),
    anonymous.delete("/api/media/assets/any"),
    anonymous.post("/api/media/folders", { name: "Sneaky" }),
    anonymous.get("/api/media/folders/any/assets"),
    anonymous.post("/api/media/folders/any/rename", { name: "X" }),
    anonymous.post("/api/media/folders/any/move", { parentId: null }),
    anonymous.post("/api/media/folders/any/visibility", {
      visibility: "public",
    }),
    anonymous.delete("/api/media/folders/any"),
    anonymous.post("/api/media/upload/presign", {
      folderId: "any",
      filename: "x.txt",
      size: 1,
      mimetype: "text/plain",
    }),
    anonymous.post("/api/media/upload/confirm", {
      folderId: "any",
      resourceKey: "media/any/key.txt",
      filename: "x.txt",
    }),
    anonymous.get(`/api/media/previews?ids=${randomUUID()}`),
    anonymous.post("/api/media/assets/bulk/delete", { ids: ["any"] }),
    anonymous.get("/api/media/stats/kpis"),
    anonymous.get("/api/media/links/origin"),
    anonymous.get("/api/media/presets"),
  ];
}

function describeStagedKeys(client: () => AxiosInstance): void {
  it("leaves a staged file no upload of the library presigned alone", async () => {
    const owner = client();
    const folderId = await createFolder(owner, "Presigned");
    const libraryPath = `media/${DEFAULT_TENANT_ID}/${folderId}`;
    const body = Buffer.from("staged by another module");
    const own = await stage(owner, folderId, {
      filename: "own.txt",
      mimetype: "text/plain",
      body,
    });
    const foreign = await Promise.all(
      [libraryPath, `exports/${libraryPath}`].map((path) =>
        WriteFile(
          {
            filename: "report.txt",
            size: body.byteLength,
            mimetype: "text/plain",
            path,
            staging: true,
          },
          body,
        ),
      ),
    );
    const keys = [
      ...foreign.map((file) => file.resourceKey),
      own.resourceKey.replace(libraryPath, `${libraryPath}/../${folderId}`),
    ];
    for (const resourceKey of keys) {
      for (const response of [
        await owner.post("/api/media/upload/abort", { folderId, resourceKey }),
        await owner.post("/api/media/upload/abort", {
          folderId: "unknown",
          resourceKey: resourceKey.replace(folderId, "unknown"),
        }),
        await confirm(owner, folderId, resourceKey, "report.txt"),
      ])
        expect(response.status, resourceKey).to.equal(HTTP_BAD_REQUEST);
    }
    for (const { resourceKey } of [...foreign, own])
      expect(await FileExists(resourceKey), resourceKey).to.equal(true);
    expect(
      (await confirm(owner, folderId, own.resourceKey, "own.txt")).status,
    ).to.equal(HTTP_OK);
    await owner.delete(`/api/media/folders/${folderId}`);
  });
}

describe("[integration] media guards — every endpoint requires auth and rights", () => {
  let owner: AxiosInstance;

  before(async function () {
    this.timeout(40_000);
    const session = await ensureOwnerSession();
    owner = authorizedClient(session.accessToken);
  });

  it("rejects anonymous calls across every media API controller", async () => {
    const responses = await Promise.all(anonymousAttempts(createClient()));
    for (const [index, response] of responses.entries()) {
      expect(response.status, `attempt #${index}`).to.equal(HTTP_UNAUTHORIZED);
    }
  });

  it("accepts 200 preview IDs and rejects 201", async () => {
    const ids = Array.from({ length: 201 }, () => randomUUID());
    const query = new URLSearchParams(ids.map((id) => ["ids", id]));
    const previews = await owner.get(`/api/media/previews?${query}`);
    expect(previews.status).to.equal(HTTP_BAD_REQUEST);
    ids.pop();
    const allowedQuery = new URLSearchParams(ids.map((id) => ["ids", id]));
    const allowed = await owner.get(`/api/media/previews?${allowedQuery}`);
    expect(allowed.status).to.equal(HTTP_OK);
    expect(allowed.data.previews).to.deep.equal({});
  });

  it("requires a nonempty list of UUIDs for previews", async () => {
    for (const query of ["", "?ids=not-a-uuid"]) {
      const response = await owner.get(`/api/media/previews${query}`);
      expect(response.status).to.equal(HTTP_BAD_REQUEST);
    }
  });

  it("hides unknown folders behind 404 for authorized users", async () => {
    const listing = await owner.get("/api/media/folders/does-not-exist/assets");
    expect(listing.status).to.equal(HTTP_NOT_FOUND);

    const presign = await owner.post("/api/media/upload/presign", {
      folderId: "does-not-exist",
      filename: "x.txt",
      size: 1,
      mimetype: "text/plain",
    });
    expect(presign.status).to.equal(HTTP_NOT_FOUND);
  });

  describeStagedKeys(() => owner);
});
