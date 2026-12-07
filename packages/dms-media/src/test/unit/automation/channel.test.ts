import {
  internal,
  type ProcedureOrigin,
} from "@antelopejs/interface-dms-automation";
import { expect } from "chai";
import { TriggerChannel } from "../../../automation/channel";
import { rearmPercent } from "../../../automation/quota-alerts";
import {
  configureMediaModule,
  DEFAULT_READ_URL_MAX_TTL_SECONDS,
  getMediaConfig,
} from "../../../config";

type Payload = { tenantId: string };

const PROCEDURE: ProcedureOrigin = {
  procedureId: "procedure-guard",
  procedureName: "Procedure guard",
  runId: "run-guard",
  chain: [],
};

describe("[unit] media automation channel and limits", () => {
  after(() => {
    configureMediaModule({});
  });

  it("hands a procedure's origin to the subscription that takes its change, and none to a member's", () => {
    const channel = new TriggerChannel<
      { includeAutomationWrites?: boolean },
      Payload
    >("test.origin");
    const origins: (ProcedureOrigin | undefined)[] = [];
    const ignoring = channel.subscribe({}, () => {
      throw new Error(
        "a procedure's change reached a subscription that skips it",
      );
    });
    const taking = channel.subscribe(
      { includeAutomationWrites: true },
      (_payload, origin) => {
        origins.push(origin);
      },
    );
    channel.emit({ payload: { tenantId: "t" } });
    channel.unsubscribe(ignoring);
    internal.RunAsProcedureOrigin(PROCEDURE, () => {
      channel.emit({ payload: { tenantId: "t" } });
    });
    channel.unsubscribe(taking);
    expect(origins).to.deep.equal([undefined, PROCEDURE]);
  });

  it("re-arms a threshold 5 points below it, or at half of it for 5 % or less", () => {
    expect([90, 6, 5, 1].map(rearmPercent)).to.deep.equal([85, 1, 2.5, 0.5]);
  });

  it("keeps a signed-link ceiling between 60 seconds and 7 days, the default otherwise", () => {
    const ceiling = (readUrlMaxTtlSeconds: number) => {
      configureMediaModule({ automation: { readUrlMaxTtlSeconds } });
      return getMediaConfig().readUrlMaxTtlSeconds;
    };
    expect(ceiling(120)).to.equal(120);
    expect(ceiling(30)).to.equal(DEFAULT_READ_URL_MAX_TTL_SECONDS);
    expect(ceiling(Number.NaN)).to.equal(DEFAULT_READ_URL_MAX_TTL_SECONDS);
    expect(ceiling(DEFAULT_READ_URL_MAX_TTL_SECONDS * 2)).to.equal(
      DEFAULT_READ_URL_MAX_TTL_SECONDS,
    );
  });
});
