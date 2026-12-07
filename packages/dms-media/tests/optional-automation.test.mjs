import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { packageRoot as root, readManifest } from "./helpers/manifest.mjs";

const manifest = readManifest();

void test("the built module loads when the optional automation interface is absent", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "dms-media-optional-"));
  const preload = path.join(dir, "block.cjs");
  writeFileSync(
    preload,
    `const Module = require("node:module");
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request.startsWith("@antelopejs/interface-dms-automation")) {
    const error = new Error("Cannot find module '" + request + "'");
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }
  return resolve.call(this, request, ...rest);
};
`,
  );
  const result = spawnSync(
    process.execPath,
    [
      "--require",
      preload,
      "-e",
      `require(${JSON.stringify(path.join(root, manifest.main))})`,
    ],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stderr);
});
