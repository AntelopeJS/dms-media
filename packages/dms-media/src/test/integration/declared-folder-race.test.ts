import { GetModel } from "@antelopejs/interface-database-decorators";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import { EnsureMediaFolder } from "@antelopejs/interface-dms-media";
import { expect } from "chai";
import { setTimeout as delay } from "node:timers/promises";
import { MediaDeclarationModel, MediaFolderModel } from "../../db";
import { declaredId } from "../../declared/records";

const KEY = "declared.race.reports";
const NAME = "Race reports";
const SETTLE_LIMIT_MS = 5000;

function folderModel() {
  return GetModel(MediaFolderModel, DEFAULT_TENANT_ID);
}

function declarationModel() {
  return GetModel(MediaDeclarationModel, DEFAULT_TENANT_ID);
}

/** Declares folders at once, each `[key, parent]`, and answers how each declaration ended. */
function declareTogether(
  folders: [key: string, parent?: string][],
): Promise<string[]> {
  return Promise.all(
    folders.map(([key, parent]) =>
      Promise.race([
        EnsureMediaFolder({
          tenantId: DEFAULT_TENANT_ID,
          key,
          name: key,
          parent,
        }).then(
          ({ status }) => status,
          (error: unknown) =>
            error instanceof Error ? error.message : String(error),
        ),
        delay(SETTLE_LIMIT_MS, "still pending"),
      ]),
    ),
  );
}

async function forgetFolders(keys: string[]): Promise<void> {
  for (const key of keys) {
    const id = declaredId(DEFAULT_TENANT_ID, "folder", key);
    await folderModel().delete(id);
    await declarationModel().delete(id);
  }
}

describe("[integration] media declared folders — parents that name each other", () => {
  after(() => forgetFolders(["x", "y", "z"]));

  it("refuses every folder of a loop of two or three declared at once, then takes them without the loop", async function () {
    this.timeout(4 * SETTLE_LIMIT_MS);
    for (const loop of [
      [
        ["x", "y"],
        ["y", "x"],
      ],
      [
        ["x", "y"],
        ["y", "z"],
        ["z", "x"],
      ],
    ] satisfies [string, string][][]) {
      const outcomes = await declareTogether(loop);
      expect(outcomes.join("\n")).to.contain("parents form a loop");
      for (const outcome of outcomes) expect(outcome).to.match(/^Media folder/);
    }
    expect(
      await declareTogether([["x"], ["y", "x"], ["z", "y"]]),
    ).to.deep.equal(["created", "created", "created"]);
  });
});

describe("[integration] media declared folders — two processes declaring one key", () => {
  const id = declaredId(DEFAULT_TENANT_ID, "folder", KEY);

  after(async () => {
    await folderModel().delete(id);
    for (const record of await declarationModel().getBy("key", KEY))
      await declarationModel().delete(record._id);
  });

  it("keeps the folder another process inserted between this one's checks and its insert", async () => {
    await folderModel().insert({
      _id: id,
      name: NAME,
      path: [],
      visibility: "private",
    });

    const result = await EnsureMediaFolder({
      tenantId: DEFAULT_TENANT_ID,
      key: KEY,
      name: NAME,
    });

    expect(result).to.deep.equal({ status: "kept", id });
    const named = (await folderModel().getAll()).filter(
      (folder) => folder.name === NAME,
    );
    expect(named.map((folder) => folder._id)).to.deep.equal([id]);
    const records = await declarationModel().getBy("key", KEY);
    expect(records.map((record) => record.targetId)).to.deep.equal([id]);
  });
});
