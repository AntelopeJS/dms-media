import { randomUUID } from "node:crypto";
import { GetModel } from "@antelopejs/interface-database-decorators";
import { DEFAULT_TENANT_ID } from "@antelopejs/interface-dms/constants";
import { TenantModel } from "@antelopejs/interface-dms/db";
import {
  type ActionType,
  type ExecutionCtx,
  internal,
  type JsonObject,
  type JsonValue,
  type LogLevel,
  type ProcedureOrigin,
  type TriggerType,
} from "@antelopejs/interface-dms-automation";
import {
  EnsureMediaFolder,
  ImportMediaAsset,
} from "@antelopejs/interface-dms-media";
import { MediaAssetModel, MediaEventModel, MediaFolderModel } from "../../db";

export interface LoggedEntry {
  level: LogLevel;
  message: string;
  value?: JsonValue;
}

/** A step context that keeps what the action logs. */
export interface RecordingCtx extends ExecutionCtx {
  logged: LoggedEntry[];
}

export function stepCtx(procedureId = "procedure-1"): RecordingCtx {
  const logged: LoggedEntry[] = [];
  return {
    procedureId,
    procedureName: `Name of ${procedureId}`,
    runId: `run-${randomUUID()}`,
    nodeId: "node-1",
    logged,
    log(level, message, value) {
      logged.push({ level, message, value });
    },
  };
}

/**
 * The action, run the way the automation module runs a step: its writes read
 * the step's run through `GetProcedureOrigin`.
 */
export function asStep<TInput, TOutput extends JsonObject | void>(
  action: ActionType<TInput, TOutput>,
): ActionType<TInput, TOutput> {
  return {
    ...action,
    execute: (value, ctx) =>
      internal.RunAsProcedureOrigin(
        {
          procedureId: ctx.procedureId,
          procedureName: ctx.procedureName ?? ctx.procedureId,
          runId: ctx.runId,
          chain: [],
        },
        () => action.execute(value, ctx),
      ),
  };
}

/** What an armed trigger received, and how to disarm it. */
export interface Capture<TPayload> {
  received: TPayload[];
  /** The origin each payload came with, in the order of `received`. */
  origins: (ProcedureOrigin | undefined)[];
  stop: () => Promise<void>;
}

/** Arms `trigger` with `config` and keeps every payload it emits. */
export async function capture<TConfig, TPayload extends JsonValue>(
  trigger: TriggerType<TConfig, TPayload, string>,
  config: TConfig,
): Promise<Capture<TPayload>> {
  const received: TPayload[] = [];
  const origins: (ProcedureOrigin | undefined)[] = [];
  const handle = await trigger.activate(config, (payload, origin) => {
    received.push(payload);
    origins.push(origin);
  });
  return { received, origins, stop: () => trigger.deactivate(handle) };
}

/** A tenant row of its own, for tests that check isolation. */
export async function newTenant(): Promise<string> {
  const tenantId = `media-automation-${randomUUID()}`;
  await GetModel(TenantModel).insert({ _id: tenantId, name: tenantId });
  return tenantId;
}

/** A declared folder of the tenant, by key. */
export async function declaredFolder(
  tenantId: string,
  key: string,
): Promise<string> {
  const result = await EnsureMediaFolder({ tenantId, key, name: key });
  return result.id;
}

/** Declares a text file of `bytes` bytes into the declared folder `folderKey`. */
export async function declaredText(
  tenantId: string,
  folderKey: string,
  name: string,
  bytes = 10,
): Promise<string> {
  const result = await ImportMediaAsset({
    tenantId,
    key: `${folderKey}/${name}`,
    folder: { key: folderKey },
    name,
    mimetype: "text/plain",
    source: { bytes: Buffer.alloc(bytes, "a") },
  });
  return result.id;
}

/** The message `work` fails with, or `"no failure"` when it succeeds. */
export async function failureOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
    return "no failure";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

export const assets = (tenantId = DEFAULT_TENANT_ID) =>
  GetModel(MediaAssetModel, tenantId);

export const folders = (tenantId = DEFAULT_TENANT_ID) =>
  GetModel(MediaFolderModel, tenantId);

export async function eventsOf(assetId: string) {
  return GetModel(MediaEventModel, DEFAULT_TENANT_ID).listByAsset(assetId);
}
