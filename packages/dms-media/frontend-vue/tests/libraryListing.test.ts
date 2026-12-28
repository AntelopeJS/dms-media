import { describe, expect, it } from "vitest";
import {
  inBrowserApp,
  type Backend,
  type BackendRead,
} from "./fixtures/serverRender";
import { useLibraryListing } from "../app/composables/library/useLibraryListing";
import type { MediaAsset } from "../app/types/media";

const FOLDER_FILES = 650;
const FOLDER_URL = "/api/media/folders/catalog/assets";
const ARCHIVE_URL = "/api/media/folders/archive/assets";

const file = (index: number): MediaAsset => ({
  id: `f${index}`,
  folderId: "catalog",
  name: `file-${String(index).padStart(4, "0")}.pdf`,
  mimetype: "application/pdf",
  size: 1000,
  alt: "",
  visibility: "inherit",
  effectiveVisibility: "private",
  url: `/media/f${index}/file.pdf`,
  hasOriginal: false,
  typeGroup: "document",
  starred: false,
  createdAt: "2026-10-01T10:00:00.000Z",
  updatedAt: "2026-10-01T10:00:00.000Z",
});

function folderBackend(files: MediaAsset[]) {
  return ({ url, query }: BackendRead) => {
    if (url !== FOLDER_URL) return {};
    const offset = Number(query.offset);
    const limit = Number(query.limit);
    const sorted = query.direction === "desc" ? [...files].reverse() : files;
    return {
      assets: sorted.slice(offset, offset + limit),
      total: files.length,
      facets: {},
    };
  };
}

function openListing(
  files = Array.from({ length: FOLDER_FILES }, (_, index) => file(index)),
  respond: Backend = folderBackend(files),
) {
  const app = inBrowserApp(() => useLibraryListing(), respond);
  const folderReads = () =>
    app.reads().filter((read) => read.includes(FOLDER_URL));
  return { listing: app.result, folderReads, files };
}

type Listing = ReturnType<typeof openListing>["listing"];

async function openCatalog(listing: Listing, loadMoreClicks: number) {
  await listing.setLocation({ kind: "folder", folderId: "catalog" });
  for (let click = 0; click < loadMoreClicks; click += 1)
    await listing.load(true);
}

/** The pages a refresh of the listing asks for. */
async function refreshedPages({
  listing,
  folderReads,
}: Pick<ReturnType<typeof openListing>, "listing" | "folderReads">) {
  const before = folderReads().length;
  await listing.refresh();
  return folderReads()
    .slice(before)
    .map((read) => read.match(/offset=\d+&limit=\d+/)?.[0]);
}

const idsOf = (assets: MediaAsset[]) => assets.map((asset) => asset.id);

describe("the explorer listing", () => {
  it("reads nothing at the root", () => {
    const { listing, folderReads } = openListing();
    expect(listing.assets.value).toEqual([]);
    expect(folderReads()).toEqual([]);
  });

  it("reads a folder page by page", async () => {
    const { listing, folderReads } = openListing();
    await listing.setLocation({ kind: "folder", folderId: "catalog" });
    expect(listing.assets.value).toHaveLength(120);
    expect(listing.total.value).toBe(FOLDER_FILES);
    expect(listing.hasMore.value).toBe(true);

    await listing.load(true);
    expect(listing.assets.value).toHaveLength(240);
    expect(listing.assets.value[120]?.id).toBe("f120");
    expect(folderReads()).toEqual([
      `GET ${FOLDER_URL}?offset=0&limit=120&sort=name&direction=asc&visibility=any&modified=any&orientation=any`,
      `GET ${FOLDER_URL}?offset=120&limit=120&sort=name&direction=asc&visibility=any&modified=any&orientation=any`,
    ]);
  });

  it("reads the next page after the files left once some are removed", async () => {
    const { listing, folderReads, files } = openListing();
    await listing.setLocation({ kind: "folder", folderId: "catalog" });
    listing.removeAssets(["f0", "f1"]);
    files.splice(0, 2);
    expect(listing.total.value).toBe(FOLDER_FILES - 2);

    await listing.load(true);
    expect(folderReads().at(-1)).toContain("offset=118&limit=120");
    expect(listing.assets.value.map((asset) => asset.id)).toEqual(
      files.slice(0, 238).map((asset) => asset.id),
    );
  });

  it("loads every file in the largest pages, and reads them again with the same sizes", async () => {
    const { listing, folderReads } = openListing();
    await listing.setLocation({ kind: "folder", folderId: "catalog" });
    await listing.loadAll();
    expect(listing.assets.value).toHaveLength(FOLDER_FILES);
    expect(listing.hasMore.value).toBe(false);
    const loaded = folderReads().map(
      (read) => read.match(/offset=\d+&limit=\d+/)?.[0],
    );
    expect(loaded).toEqual([
      "offset=0&limit=120",
      "offset=120&limit=500",
      "offset=620&limit=500",
    ]);

    await listing.refresh();
    expect(
      folderReads()
        .slice(loaded.length)
        .map((read) => read.match(/offset=\d+&limit=\d+/)?.[0]),
    ).toEqual(loaded);
    expect(listing.assets.value).toHaveLength(FOLDER_FILES);
  });

  it("starts again from the first page when the filters change, and shows the pages of a previous key at once", async () => {
    const { listing, folderReads } = openListing();
    await listing.setLocation({ kind: "folder", folderId: "catalog" });
    await listing.load(true);
    await listing.setFilters({ direction: "desc" });
    expect(listing.assets.value).toHaveLength(120);
    expect(listing.assets.value[0]?.id).toBe(`f${FOLDER_FILES - 1}`);
    expect(folderReads().at(-1)).toContain(
      "offset=0&limit=120&sort=name&direction=desc",
    );

    const back = listing.setFilters({ direction: "asc" });
    await nextTick();
    expect(listing.assets.value).toHaveLength(240);
    await back;
  });

  it("places a new file where the sort puts it and counts one beyond the loaded pages", async () => {
    const { listing } = openListing();
    await listing.setLocation({ kind: "folder", folderId: "catalog" });
    listing.insertAsset({ ...file(9000), name: "file-0000a.pdf" });
    expect(listing.assets.value[1]?.id).toBe("f9000");
    listing.insertAsset({ ...file(9001), name: "zzz.pdf" });
    expect(listing.assets.value).toHaveLength(121);
    expect(listing.total.value).toBe(FOLDER_FILES + 2);
  });
});

describe("the loaded pages of the explorer listing", () => {
  it("reads the files loaded page by page again in one request", async () => {
    const { listing, folderReads, files } = openListing();
    await openCatalog(listing, 3);
    expect(await refreshedPages({ listing, folderReads })).toEqual([
      "offset=0&limit=480",
    ]);
    expect(idsOf(listing.assets.value)).toEqual(idsOf(files.slice(0, 480)));
    expect(listing.hasMore.value).toBe(true);
  });

  it("never asks for more files than the API serves in a page", async () => {
    const { listing, folderReads, files } = openListing();
    await openCatalog(listing, 4);
    expect(await refreshedPages({ listing, folderReads })).toEqual([
      "offset=0&limit=480",
      "offset=480&limit=120",
    ]);
    expect(idsOf(listing.assets.value)).toEqual(idsOf(files.slice(0, 600)));
  });

  it("fills the place of removed files when it reads the loaded pages again", async () => {
    const { listing, folderReads, files } = openListing();
    await openCatalog(listing, 0);
    listing.removeAssets(["f0", "f1"]);
    files.splice(0, 2);
    await listing.load(true);
    expect(await refreshedPages({ listing, folderReads })).toEqual([
      "offset=0&limit=240",
    ]);
  });

  it("offers no more files once a page came back empty, whatever the total says", async () => {
    const files = Array.from({ length: 120 }, (_, index) => file(index));
    const answer = folderBackend(files);
    const { listing } = openListing(files, (read) => ({
      ...answer(read),
      total: 121,
    }));
    await openCatalog(listing, 0);
    expect(listing.hasMore.value).toBe(true);
    await listing.load(true);
    expect(listing.hasMore.value).toBe(false);
    expect(listing.assets.value).toHaveLength(120);
  });

  it("shows none of a folder's files in the one opened as soon as its next page showed", async () => {
    const files = Array.from({ length: FOLDER_FILES }, (_, index) =>
      file(index),
    );
    const answer = folderBackend(files);
    const archived = { ...file(9000), folderId: "archive" };
    let answerArchive = (): void => undefined;
    const archive = new Promise<object>((resolve) => {
      answerArchive = () =>
        resolve({ assets: [archived], total: 1, facets: {} });
    });
    const { listing } = openListing(files, (read) =>
      read.url === ARCHIVE_URL ? archive : answer(read),
    );
    await openCatalog(listing, 0);
    let opened: Promise<void> | undefined;
    watch(
      () => listing.assets.value.length,
      (count) => {
        if (count === 240)
          opened = listing.setLocation({ kind: "folder", folderId: "archive" });
      },
    );
    await listing.load(true);
    expect(opened).toBeDefined();
    expect(listing.assets.value).toEqual([]);
    answerArchive();
    await opened;
    expect(idsOf(listing.assets.value)).toEqual(["f9000"]);
  });

  it("keeps the next page when it is asked for twice at once", async () => {
    const { listing, files } = openListing();
    await openCatalog(listing, 0);
    await Promise.all([listing.load(true), listing.load(true)]);
    expect(idsOf(listing.assets.value)).toEqual(idsOf(files.slice(0, 240)));
  });

  it("counts the files of the folder as its newest page does", async () => {
    const { listing, files } = openListing();
    await openCatalog(listing, 0);
    files.push(file(9000));
    await listing.load(true);
    expect(listing.total.value).toBe(FOLDER_FILES + 1);
  });
});
