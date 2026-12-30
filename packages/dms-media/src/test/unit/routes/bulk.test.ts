import { HTTPResult } from "@antelopejs/interface-api";
import { expect } from "chai";
import { applyToEach } from "../../../routes/media/bulk";

describe("[unit] routes/media/bulk — applyToEach", () => {
  it("records HTTPResult refusals and keeps going across remaining ids", async () => {
    const outcome = await applyToEach(["a1", "a2", "a2"], async (id) => {
      if (id === "a1")
        throw new HTTPResult(403, "$dms_media.refusals.manage_root_denied");
    });
    expect(outcome).to.deep.equal({
      done: ["a2"],
      refused: [
        {
          id: "a1",
          status: 403,
          message: "$dms_media.refusals.manage_root_denied",
        },
      ],
    });
  });

  it("rethrows unexpected non-HTTPResult errors instead of swallowing them", async () => {
    let caught: unknown;
    try {
      await applyToEach(["a1"], async () => {
        throw new Error("storage exploded");
      });
    } catch (error) {
      caught = error;
    }
    expect(caught).to.be.instanceOf(Error);
    expect(caught instanceof Error ? caught.message : "").to.equal(
      "storage exploded",
    );
  });
});
