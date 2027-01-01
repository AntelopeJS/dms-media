import { builtinEnvironments, type Environment } from "vitest/runtime";

/** Node, with each component compiled for the browser instead of the server. */
export default {
  ...builtinEnvironments.node,
  name: "browser-build",
  viteEnvironment: "client",
} satisfies Environment;
