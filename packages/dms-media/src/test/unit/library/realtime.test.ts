import { AsyncLocalStorage } from "node:async_hooks";
import type { ProcedureOrigin } from "@antelopejs/interface-dms-automation";
import { expect } from "chai";
import {
  type RealtimeMessage,
  SubscribeMessage,
} from "@antelopejs/interface-dms";
import { MEDIA_LIBRARY_TOPIC } from "../../../constants";
import {
  currentProcedureOrigin,
  useProcedureOriginReader,
} from "../../../automation/origin";
import {
  announceLibraryChange,
  cancelLibraryChange,
} from "../../../library/realtime";

const SHORT_WINDOW_MS = 20;
const SETTLE_MS = 150;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("[unit] library — realtime", () => {
  let messages: RealtimeMessage[];
  let unsubscribe: () => void;

  beforeEach(() => {
    cancelLibraryChange();
    messages = [];
    unsubscribe = SubscribeMessage(MEDIA_LIBRARY_TOPIC, (message) => {
      messages.push(message);
    });
  });

  afterEach(() => {
    unsubscribe();
    cancelLibraryChange();
  });

  it("announces a burst of changes once, with how many it stands for", async () => {
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    await wait(SETTLE_MS);
    expect(messages).to.have.length(1);
    expect(messages[0]?.payload).to.deep.equal({ count: 3 });
  });

  it("announces each tenant's changes to that tenant alone", async () => {
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    announceLibraryChange("t2", SHORT_WINDOW_MS);
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    await wait(SETTLE_MS);
    expect(
      messages.map(({ tenantId, payload }) => [tenantId, payload?.count]),
    ).to.have.deep.members([
      ["t1", 2],
      ["t2", 1],
    ]);
  });

  it("starts counting again after an announcement", async () => {
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    await wait(SETTLE_MS);
    announceLibraryChange("t1", SHORT_WINDOW_MS);
    await wait(SETTLE_MS);
    expect(messages.map((message) => message.payload?.count)).to.deep.equal([
      1, 1,
    ]);
  });

  it("flushes outside the writer's async context, so a handler reads no step origin", async () => {
    const steps = new AsyncLocalStorage<ProcedureOrigin>();
    useProcedureOriginReader(() => steps.getStore());
    const seen: unknown[] = [];
    const off = SubscribeMessage(MEDIA_LIBRARY_TOPIC, () => {
      seen.push(currentProcedureOrigin());
    });
    try {
      steps.run(
        { procedureId: "p", procedureName: "P", runId: "r", chain: [] },
        () => {
          announceLibraryChange("t1", SHORT_WINDOW_MS);
        },
      );
      await wait(SETTLE_MS);
    } finally {
      off();
      useProcedureOriginReader(undefined);
    }
    expect(seen).to.deep.equal([undefined]);
  });

  it("answers no origin when the interface copy has no GetProcedureOrigin", () => {
    useProcedureOriginReader(undefined);
    expect(currentProcedureOrigin()).to.equal(undefined);
  });
});
