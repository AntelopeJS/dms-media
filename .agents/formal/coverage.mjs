import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkSpec } from "@antelopejs/tooling-configs/formal";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * The text of one declaration in an oxfmt-formatted file: from the line that
 * declares `name` with `function` or as an `async` method, to the first line
 * that closes it at the same indentation.
 *
 * @param {string} file Repository path
 * @param {string} name Function or method name
 * @returns {string} The declaration's text
 */
function declarationText(file, name) {
  const lines = readFileSync(path.join(REPO, file), "utf8").split("\n");
  const head = new RegExp(
    `^(\\s*)(?:export\\s+)?(?:private\\s+|static\\s+)*(?:async\\s+function\\s+|function\\s+|async\\s+)${name}\\s*[(<]`,
  );
  const starts = lines.flatMap((line, index) =>
    head.test(line) ? [index] : [],
  );
  if (starts.length !== 1) {
    throw new Error(
      `${file}#${name}: ${starts.length} declarations found, expected 1`,
    );
  }
  const [start] = starts;
  const indent = head.exec(lines[start])?.[1] ?? "";
  const end = lines.findIndex(
    (line, index) => index > start && line === `${indent}}`,
  );
  if (end < 0) throw new Error(`${file}#${name}: no closing brace`);
  return lines.slice(start, end + 1).join("\n");
}

/**
 * Builds fingerprint comparison and recording helpers for one formal skill.
 *
 * @param {{
 *   dir: string;
 *   covered: Record<string, string[]>;
 *   recorded: { functions: Record<string, string> };
 * }} options
 */
export function createCoverage({ dir, covered, recorded }) {
  const recordPath = path.join(dir, "coverage-record.mjs");
  const coveredFiles = Object.keys(covered);

  /** @returns {Record<string, string>} Each covered function's fingerprint */
  function fingerprints() {
    /** @type {Record<string, string>} */
    const result = {};
    for (const [file, names] of Object.entries(covered)) {
      for (const name of names) {
        result[`${file}#${name}`] = createHash("sha256")
          .update(declarationText(file, name))
          .digest("hex")
          .slice(0, 16);
      }
    }
    return result;
  }

  /** @returns {string[]} The covered functions that differ from the record, or are new or gone */
  function staleFunctions() {
    const current = fingerprints();
    const keys = new Set([
      ...Object.keys(recorded.functions),
      ...Object.keys(current),
    ]);
    return [...keys]
      .filter((key) => recorded.functions[key] !== current[key])
      .sort();
  }

  /**
   * Records the current fingerprints. Refuses while a covered file has
   * uncommitted changes, so the commit of the record holds the code it describes.
   *
   * @returns {{ functions: Record<string, string> }} The new record
   */
  function writeRecord() {
    const uncommitted = execFileSync(
      "git",
      ["status", "--porcelain", "--", ...coveredFiles],
      { cwd: REPO, encoding: "utf8" },
    );
    if (uncommitted !== "") {
      throw new Error("commit the covered files before recording them");
    }
    const record = { functions: fingerprints() };
    writeFileSync(
      recordPath,
      `/** Each covered function's fingerprint when the model was last confirmed against it. Written by \`check.mjs --sync\`. */\nexport default ${JSON.stringify(record, null, 2)};\n`,
    );
    return record;
  }

  return { staleFunctions, writeRecord };
}

/**
 * @param {string} text
 * @param {string} part
 * @returns {number}
 */
export function occurrences(text, part) {
  return text.split(part).length - 1;
}

/**
 * Checks every configuration, and fails when a covered function changed since the record.
 *
 * @param {{
 *   dir: string;
 *   spec: string;
 *   configs: string[];
 *   findings: Partial<Record<string, Record<string, number>>>;
 *   changes: string;
 *   staleFunctions: () => string[];
 * }} options
 */
export async function checkModel({
  dir,
  spec,
  configs,
  findings,
  changes,
  staleFunctions,
}) {
  const stale = staleFunctions();
  for (const key of stale) console.log(`STALE ${key}`);
  for (const config of configs) {
    await checkSpec({
      dir,
      spec,
      config,
      findings: (Object.hasOwn(findings, config) && findings[config]) || {},
    });
  }
  if (stale.length > 0) {
    console.log(
      `The covered code changed since the record. ${changes} shows how: update ${spec}.tla to match, then run check.mjs --sync.`,
    );
    process.exit(1);
  }
}
