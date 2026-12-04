import { antelopeFmtPreset } from "@antelopejs/tooling-configs/oxc/fmt";

export default antelopeFmtPreset({
  ignorePatterns: ["packages/dms-media/frontend-vue/eslint-suppressions.json"],
});
