import type { MediaAsset } from "../../app/types/media";

/** An image of the library as the API answers it. */
export function mediaFile(changes: Partial<MediaAsset> = {}): MediaAsset {
  const id = changes.id ?? "a";
  return {
    id,
    folderId: "folder",
    name: `${id}.png`,
    mimetype: "image/png",
    typeGroup: "image",
    size: 1,
    url: `/media/${id}/${id}.png`,
    visibility: "inherit",
    effectiveVisibility: "private",
    hasOriginal: false,
    starred: false,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
    ...changes,
  };
}
