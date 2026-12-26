import { ImplementInterface } from "@antelopejs/interface-core";
import { AddFrontendModule } from "@antelopejs/interface-dms/page";
import { Logging } from "@antelopejs/interface-core/logging";
import "./db";
import type { ScheduledTask } from "node-cron";
import {
  registerAutomationNodes,
  unregisterAutomationNodes,
} from "./automation";
import { type DmsMediaConfig, configureMediaModule } from "./config";
import { registerMediaCrons } from "./crons";
import { frontendModule } from "./frontend-module";
import { cancelLibraryChange } from "./library/realtime";
import { startTenantExport, stopTenantExport } from "./tenant-export";
import { startUserErasure, stopUserErasure } from "./user-erasure";

export * from "./acl";
export * from "./bindings";
export * from "./config";
export * from "./constants";
export * from "./crons";
export * from "./db";
export * from "./derivatives";
export * from "./frontend-module";
export * from "./pages";
export * from "./presets";
export * from "./routes";
export * from "./transform";
export * from "./types";
export type {
  AclEntry,
  AclRight,
  AclSubject,
  AclSubjectKind,
} from "@antelopejs/interface-dms-media";

let cronTasks: ScheduledTask[] = [];

export async function construct(config: DmsMediaConfig = {}): Promise<void> {
  configureMediaModule(config);
  ImplementInterface(
    await import("@antelopejs/interface-dms-media"),
    await import("./implementations/interface-dms-media"),
  );
  await AddFrontendModule(frontendModule());
}

export async function start(): Promise<void> {
  cronTasks = registerMediaCrons();
  await registerAutomationNodes();
  startUserErasure();
  startTenantExport();
}

export async function stop(): Promise<void> {
  stopUserErasure();
  stopTenantExport();
  await unregisterAutomationNodes().catch((error: unknown) =>
    Logging.Error("The media automation nodes failed to unregister", error),
  );
  cancelLibraryChange();
  const teardowns = await Promise.allSettled(
    cronTasks.map(async (task) => task.destroy()),
  );
  for (const teardown of teardowns) {
    if (teardown.status === "rejected") {
      Logging.Error("A cron task failed to stop", teardown.reason);
    }
  }
  cronTasks = [];
}
