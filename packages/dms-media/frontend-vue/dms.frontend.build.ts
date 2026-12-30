import { defineDmsFrontendBuild } from "#dms/frontend-build";

/** The build of the frontend module: its auto-imports. */
export default defineDmsFrontendBuild((build) => {
  build.registerAutoImports(["app/composables", "app/utils"]);
});
