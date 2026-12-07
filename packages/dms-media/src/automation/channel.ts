import { Logging } from "@antelopejs/interface-core/logging";
import {
  type JsonObject,
  type JsonSchema,
  type ProcedureOrigin,
  type TriggerType,
} from "@antelopejs/interface-dms-automation";
import { withFieldLabels } from "./labels";
import { currentProcedureOrigin } from "./origin";
import type { AutomationOriginFields } from "./recorded";

/** Settings every media trigger reads, besides its own filters. */
export interface TriggerSettings {
  /** Fires only for this tenant; empty fires for every tenant. */
  tenantId?: string;
  /** Also fires for changes a procedure's media action made. */
  includeAutomationWrites?: boolean;
}

/** What every media trigger hands the graph: one tenant's change. */
export type TriggerPayload = JsonObject & { tenantId: string };

/** A payload, with what the filters read besides it. */
export interface ChannelEvent<TPayload extends TriggerPayload> {
  payload: TPayload;
  /** Ancestor ids then the folder id of the change, for folder filters. */
  folderPathIds?: readonly string[];
}

type EventFilter<TConfig, TPayload extends TriggerPayload> = (
  config: Partial<TConfig>,
  event: ChannelEvent<TPayload>,
) => boolean;

/** Receives a payload and the origin of the procedure write that caused it, when one did. */
type SubscriptionEmit<TPayload> = (
  payload: TPayload,
  origin?: ProcedureOrigin,
) => void;

interface Subscription<TConfig, TPayload> {
  config: Partial<TConfig>;
  emit: SubscriptionEmit<TPayload>;
}

/**
 * How a trigger treats a change a procedure's write caused: `filtered`
 * delivers it only with `includeAutomationWrites`;
 * `delivered` delivers it like any other change.
 */
export type AutomationWritePolicy = "filtered" | "delivered";

const channels = new Set<{ clear(): void; readonly isArmed: boolean }>();

/** Whether a tenant's events reach a subscription with these settings. */
export function acceptsTenant(
  config: TriggerSettings,
  tenantId: string,
): boolean {
  const wanted = config.tenantId?.trim();
  return !wanted || wanted === tenantId;
}

/** The origin fields of an event fired in the call chain of a procedure's write. */
function originFields(
  origin: ProcedureOrigin | undefined,
): AutomationOriginFields {
  if (!origin) return {};
  return { originProcedureId: origin.procedureId, originRunId: origin.runId };
}

/** Whether a subscription with these settings takes an event a procedure caused or not. */
function acceptsOrigin(
  config: TriggerSettings,
  isAutomationWrite: boolean,
): boolean {
  return !isAutomationWrite || config.includeAutomationWrites === true;
}

/**
 * The in-process fan-out of one trigger: every armed subscription of this
 * instance receives the events its settings accept. A subscriber that throws
 * is logged and the others still receive the event. Subscribers deduplicate
 * on the payload's `deliveryId`.
 */
export class TriggerChannel<
  TConfig extends TriggerSettings,
  TPayload extends TriggerPayload,
> {
  private readonly subscriptions = new Map<
    string,
    Subscription<TConfig, TPayload>
  >();

  private nextIndex = 1;

  constructor(
    readonly id: string,
    private readonly accepts: EventFilter<TConfig, TPayload> = () => true,
    readonly automationWrites: AutomationWritePolicy = "filtered",
  ) {
    channels.add(this);
  }

  get isArmed(): boolean {
    return this.subscriptions.size > 0;
  }

  /** The settings of every armed subscription. */
  configs(): Partial<TConfig>[] {
    return [...this.subscriptions.values()].map(
      (subscription) => subscription.config,
    );
  }

  subscribe(
    config: Partial<TConfig> | undefined,
    emit: SubscriptionEmit<TPayload>,
  ): string {
    const handle = `${this.id}:${this.nextIndex}`;
    this.nextIndex += 1;
    this.subscriptions.set(handle, { config: config ?? {}, emit });
    return handle;
  }

  unsubscribe(handle: string): void {
    this.subscriptions.delete(handle);
  }

  /**
   * Emits a change: one a procedure's write caused carries the procedure and
   * its run, and hands its origin to the subscriptions so the automation
   * module can chain the run it starts and stop a loop.
   */
  emit(event: ChannelEvent<TPayload>): void {
    const origin = currentProcedureOrigin();
    const isFiltered = this.automationWrites === "filtered";
    const isAutomationWrite = isFiltered && origin !== undefined;
    const payload = { ...event.payload, ...originFields(origin) };
    const receivers = [...this.subscriptions].filter(
      ([, { config }]) =>
        acceptsTenant(config, payload.tenantId) &&
        acceptsOrigin(config, isAutomationWrite) &&
        this.accepts(config, { ...event, payload }),
    );
    if (receivers.length === 0) return;
    for (const [handle, subscription] of receivers)
      this.deliver(handle, subscription, payload, origin);
  }

  clear(): void {
    this.subscriptions.clear();
  }

  private deliver(
    handle: string,
    subscription: Subscription<TConfig, TPayload>,
    payload: TPayload,
    origin: ProcedureOrigin | undefined,
  ): void {
    try {
      subscription.emit(payload, origin);
    } catch (error) {
      Logging.Warn(
        `[dms-media] Automation subscription "${handle}" failed on a "${this.id}" event:`,
        error,
      );
    }
  }
}

/** Whether any media trigger has a subscription on this instance. */
export function isAnyTriggerArmed(): boolean {
  return [...channels].some((channel) => channel.isArmed);
}

/** Drops every subscription of every trigger, so a restarted module starts from nothing. */
export function clearTriggerSubscriptions(): void {
  for (const channel of channels) channel.clear();
}

/** A trigger's texts and its own settings and outputs. */
export interface TriggerSpec {
  name: string;
  description: string;
  icon: string;
  configProperties: Record<string, JsonSchema>;
  outputProperties: Record<string, JsonSchema>;
}

const TENANT_CONFIG: JsonSchema = {
  type: "string",
  maxLength: 255,
  description: "$dms_media.automation.filters.tenant_id",
};

const AUTOMATION_WRITES_CONFIG: JsonSchema = {
  type: "boolean",
  default: false,
  description: "$dms_media.automation.filters.include_automation_writes",
};

const ACTOR_KINDS = ["member", "declared", "automation"];

const COMMON_OUTPUTS = {
  tenantId: {
    type: "string",
    description: "$dms_media.automation.outputs.tenant_id",
  },
  deliveryId: {
    type: "string",
    description: "$dms_media.automation.outputs.delivery_id",
  },
  actorId: {
    type: "string",
    description: "$dms_media.automation.outputs.actor_id",
  },
  actorName: {
    type: "string",
    description: "$dms_media.automation.outputs.actor_name",
  },
  actorKind: { type: "string", enum: ACTOR_KINDS },
  at: { type: "string", description: "$dms_media.automation.outputs.at" },
  originProcedureId: {
    type: "string",
    description: "$dms_media.automation.outputs.origin_procedure_id",
  },
  originRunId: {
    type: "string",
    description: "$dms_media.automation.outputs.origin_run_id",
  },
} satisfies Record<string, JsonSchema>;

/** The `includeAutomationWrites` setting, which only a `filtered` trigger offers. */
interface AutomationWritesSetting {
  includeAutomationWrites?: JsonSchema;
}

function automationWritesConfig(
  policy: AutomationWritePolicy,
): AutomationWritesSetting {
  if (policy === "filtered")
    return { includeAutomationWrites: AUTOMATION_WRITES_CONFIG };
  return {};
}

/**
 * The trigger type of a channel. Every media trigger arms on every instance
 * (`replicated`): the change exists only in the process that made it.
 */
export function channelTrigger<
  TConfig extends TriggerSettings,
  TPayload extends TriggerPayload,
>(
  channel: TriggerChannel<TConfig, TPayload>,
  spec: TriggerSpec,
): TriggerType<Partial<TConfig>, TPayload, string> {
  return {
    id: channel.id,
    name: spec.name,
    description: spec.description,
    icon: spec.icon,
    cluster: "replicated",
    configSchema: withFieldLabels({
      type: "object",
      properties: {
        tenantId: TENANT_CONFIG,
        ...spec.configProperties,
        ...automationWritesConfig(channel.automationWrites),
      },
    }),
    outputSchema: {
      type: "object",
      properties: { ...COMMON_OUTPUTS, ...spec.outputProperties },
    },
    activate(config, emit) {
      return Promise.resolve(channel.subscribe(config, emit));
    },
    deactivate(handle) {
      channel.unsubscribe(handle);
      return Promise.resolve();
    },
  };
}
