import { GetModel } from "@antelopejs/interface-database-decorators";
import { expect } from "chai";
import { MediaEventModel } from "../../db";

const TENANT = "media-event-retention";
const OTHER_TENANT = "media-event-retention-other";
const CUTOFF = new Date("2026-05-02T12:00:00.000Z");
const JUST_BEFORE = new Date(CUTOFF.getTime() - 1);
const JUST_AFTER = new Date(CUTOFF.getTime() + 1);

async function seed(tenantId: string, dates: Record<string, Date>) {
  const model = GetModel(MediaEventModel, tenantId);
  for (const [_id, createdAt] of Object.entries(dates)) {
    await model.insert({
      _id,
      kind: "asset.upload",
      actorId: "user",
      actorName: "User",
      targetName: "file",
    });
    await model.table.get(_id).update({ createdAt }).run();
  }
  return model;
}

async function idsOf(model: MediaEventModel): Promise<string[]> {
  return (await model.getAll()).map((event) => event._id).sort();
}

describe("[integration] activity retention", () => {
  it("deletes only the workspace's events from before the cutoff, and counts them", async () => {
    const model = await seed(TENANT, {
      ancient: new Date(0),
      before: JUST_BEFORE,
      at: CUTOFF,
      after: JUST_AFTER,
    });
    const other = await seed(OTHER_TENANT, { elsewhere: JUST_BEFORE });
    try {
      expect(await model.deleteOlderThan(CUTOFF)).to.equal(2);
      expect(await idsOf(model)).to.deep.equal(["after", "at"]);
      expect(await idsOf(other)).to.deep.equal(["elsewhere"]);
      expect(await model.deleteOlderThan(CUTOFF)).to.equal(0);
    } finally {
      await model.table.delete().run();
      await other.table.delete().run();
    }
  });
});
