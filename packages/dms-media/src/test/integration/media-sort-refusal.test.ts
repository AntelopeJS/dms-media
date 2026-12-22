import { Query } from "@antelopejs/interface-database";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { expect } from "chai";
import { MediaAssetModel } from "../../db";
import { loadSortedIds } from "../../library/listing";
import { patchMethod } from "../helpers/prototype";
import { asset } from "../unit/library/fixtures";

const FOLDER = "sort-refusal";
const day = (date: number) => new Date(Date.UTC(2026, 0, date));

/** Runs `act` while every sort fails with an error named `name`. */
async function refusingSorts<T>(
  name: string,
  act: () => Promise<T>,
): Promise<T> {
  const restore = patchMethod<Query<unknown>, "run">(
    Query.prototype,
    "run",
    (run) =>
      async function (this: Query<unknown>) {
        if (!this.stages.some((stage) => stage.stage === "orderBy"))
          return run.call(this);
        throw Object.assign(new Error("sort refused"), { name });
      },
  );
  try {
    return await act();
  } finally {
    restore();
  }
}

describe("[integration] library listing where the database refuses a sort", () => {
  let model: MediaAssetModel;

  before(async () => {
    model = GetModel(MediaAssetModel, "sort-refusal");
    await model.table
      .insert([
        asset("small", { folderId: FOLDER, size: 1, createdAt: day(3) }),
        asset("large", { folderId: FOLDER, size: 9, createdAt: day(1) }),
        asset("medium", { folderId: FOLDER, size: 5, createdAt: day(4) }),
        asset("heavy", { folderId: FOLDER, size: 7, createdAt: day(2) }),
      ])
      .run();
  });

  after(async () => {
    await model.table.delete().run();
  });

  it("cuts the page from every row when RethinkDB has too many to sort", async () => {
    const page = { direction: "desc", offset: 1, limit: 2 } as const;
    const [bySize, byDate] = await refusingSorts("ReqlResourceError", () =>
      Promise.all([
        loadSortedIds(model, [FOLDER], [], { ...page, sort: "size" }),
        loadSortedIds(model, [FOLDER], [], { ...page, sort: "date" }),
      ]),
    );
    expect(bySize).to.deep.equal(["heavy", "medium"]);
    expect(byDate).to.deep.equal(["small", "heavy"]);
  });

  it("does not read every row after another error", async () => {
    const failure = await refusingSorts("MongoServerError", () =>
      loadSortedIds(model, [FOLDER], [], {
        sort: "size",
        direction: "desc",
        offset: 0,
        limit: 2,
      }),
    ).catch(String);
    expect(failure).to.equal("MongoServerError: sort refused");
  });
});
