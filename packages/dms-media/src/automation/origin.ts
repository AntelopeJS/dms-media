import type { ProcedureOrigin } from "@antelopejs/interface-dms-automation";

type OriginReader = () => ProcedureOrigin | undefined;

let reader: OriginReader = () => undefined;

/** Reads the origin through the automation interface once it is loaded; a copy without `GetProcedureOrigin` answers `undefined`. */
export function useProcedureOriginReader(next: OriginReader | undefined): void {
  reader = next ?? (() => undefined);
}

/**
 * The procedure step whose async context made the current write, or
 * `undefined` outside one and while the optional automation interface is not
 * installed.
 */
export function currentProcedureOrigin(): ProcedureOrigin | undefined {
  return reader();
}
