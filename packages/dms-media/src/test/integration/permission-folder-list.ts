import type { AxiosInstance } from "axios";
import { expect } from "chai";
import { z } from "zod";
import { readBody } from "../helpers/bodies";
import {
  folders,
  HTTP_OK,
  owner,
  sessions,
} from "../helpers/permissions-world";

const COUNTED_FIELDS = ["fileCount", "size", "starred"];

const visibleFoldersBody = z.object({
  folders: z.array(
    z.object({
      id: z.string(),
      shell: z.boolean(),
      rights: z.object({ read: z.boolean() }),
    }),
  ),
});

const folderListBody = z.object({
  folders: z.array(z.record(z.string(), z.unknown())),
});

/** The folders a route answers `client`, whole. */
async function listedFolders(client: AxiosInstance, path: string) {
  const response = await client.get(path);
  expect(response.status, path).to.equal(HTTP_OK);
  return readBody(response, folderListBody).folders;
}

/** The folders the light list answers each member, run after the tree suites. */
export function folderListSuites(): void {
  describe("folder list", () => {
    it("lists the folders of the tree without their counts, to every member alike", async () => {
      const { viewer, secretMember, clerk, folderManager, outsider } = sessions;
      const members = [viewer, secretMember, clerk, folderManager, outsider];
      for (const client of [owner, ...members.map((member) => member.client)]) {
        const tree = await listedFolders(client, "/api/media/tree");
        expect(await listedFolders(client, "/api/media/folders")).to.deep.equal(
          tree.map((folder) =>
            Object.fromEntries(
              Object.entries(folder).filter(
                ([field]) => !COUNTED_FIELDS.includes(field),
              ),
            ),
          ),
        );
      }
    });

    it("lists a member no folder but those they open and the shells on the way", async () => {
      const response =
        await sessions.secretMember.client.get("/api/media/folders");
      const seen = new Map(
        readBody(response, visibleFoldersBody).folders.map((folder) => [
          folder.id,
          folder,
        ]),
      );
      expect(seen.get(folders.restricted)?.rights.read).to.equal(true);
      expect(seen.get(folders.vault)).to.deep.include({
        shell: true,
        rights: { read: false },
      });
      expect(seen.has(folders.library)).to.equal(false);
      expect(seen.has(folders.stock)).to.equal(false);
    });
  });
}
