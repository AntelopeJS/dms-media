import type { MediaFolder, MediaTree } from "../../app/types/media";

/** A folder of the library its reader manages, as the API answers it. */
export function mediaFolder(changes: Partial<MediaFolder> = {}): MediaFolder {
  const id = changes.id ?? "folder";
  return {
    id,
    name: id,
    parentId: null,
    shell: false,
    bound: false,
    binding: null,
    link: null,
    acceptsSubfolders: true,
    accepts: null,
    visibility: "private",
    hasOwnAcl: false,
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
    rights: { read: true, write: true, manage: true },
    fileCount: 0,
    size: 0,
    starred: false,
    ...changes,
  };
}

/** The library's folders, as the tree route answers them. */
export function mediaTree(folders: MediaFolder[]): MediaTree {
  return {
    folders,
    root: { write: true, manage: true, fileCount: 0, size: 0 },
    views: { starred: 0, missingAlt: 0 },
    isOwner: true,
    maxUploadBytes: 1_000_000,
    allowedMimetypes: ["*"],
    quotaBytes: null,
  };
}
