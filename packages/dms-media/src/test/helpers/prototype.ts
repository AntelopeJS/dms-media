import { Query } from "@antelopejs/interface-database";

/** Replaces a prototype method with `wrap(original)` and returns the call that puts the original back. */
export function patchMethod<Owner extends object, Key extends keyof Owner>(
  owner: Owner,
  key: Key,
  wrap: (original: Owner[Key]) => Owner[Key],
): () => void {
  const original = owner[key];
  owner[key] = wrap(original);
  return () => {
    owner[key] = original;
  };
}

/** Records the stage names of every `Query.prototype.run` call until `restore()` is called. */
export function captureQueryStages(skip = 0) {
  const stages: string[][] = [];
  const restore = patchMethod<Query<unknown>, "run">(
    Query.prototype,
    "run",
    (run) =>
      function (this: Query<unknown>) {
        stages.push(this.stages.slice(skip).map((stage) => stage.stage));
        return run.call(this);
      },
  );
  return { stages, restore };
}
