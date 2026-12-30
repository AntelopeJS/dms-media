import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { version as DMS_VERSION } from "@antelopejs/dms/package.json";
import { defineConfig } from "@antelopejs/interface-core/config";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { isString } from "../guards";
import { SETUP_TOKEN } from "./helpers/setup-token";
import STACK_MODULES from "./stack-modules.json";

const LOCAL_BUILD_COMMAND = process.env.DMS_PREBUILT ? [] : ["pnpm build"];
const JWT_SECRET = "test-jwt-secret-of-at-least-32-bytes";
const HTML_RENDER_SECRET = "test-html-render-secret";
const MONGO_BINARY_VERSION = "8.0.8";
const LOCAL_HOST = "127.0.0.1";
const EPHEMERAL_PORT = 0;
const UNUSED_SMTP_PORT = 1;
const TEST_SENDER = "dms-media@test.local";

let mongod: MongoMemoryReplSet;
let storageDir: string;

/** Asks the OS for a free port so concurrent suite runs never collide. */
async function findFreePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once("error", reject);
    probe.listen(EPHEMERAL_PORT, LOCAL_HOST, resolve);
  });
  const address = probe.address();
  const port = !address || isString(address) ? undefined : address.port;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  if (port === undefined) throw new Error("Invalid probe address");
  return port;
}

export default defineConfig({
  name: "dms-media-test",
  cacheFolder: ".antelope/cache",
  logging: {
    channelFilter: {
      "*": "warn",
    },
  },
  modules: {
    local: {
      source: {
        type: "local",
        path: ".",
        installCommand: LOCAL_BUILD_COMMAND,
      },
      config: {},
    },
    dms: {
      source: {
        type: "package",
        package: "@antelopejs/dms",
        version: DMS_VERSION,
      },
      config: {
        auth: {
          jwtSecret: JWT_SECRET,
        },
        /**
         * Outside development, which the test run is not, dms 0.10 refuses
         * to start without a render secret of its own.
         */
        htmlRender: {
          serviceSecret: HTML_RENDER_SECRET,
        },
      },
    },
    mongodb: {
      source: {
        type: "package",
        package: "@antelopejs/mongodb",
        version: STACK_MODULES["@antelopejs/mongodb"],
      },
    },
    "event-store-database": {
      source: {
        type: "package",
        package: "@antelopejs/event-store-database",
        version: STACK_MODULES["@antelopejs/event-store-database"],
      },
    },
    "auth-jwt": {
      source: {
        type: "package",
        package: "@antelopejs/auth-jwt",
        version: STACK_MODULES["@antelopejs/auth-jwt"],
      },
      config: {
        secret: JWT_SECRET,
      },
    },
    api: {
      source: {
        type: "package",
        package: "@antelopejs/api",
        version: STACK_MODULES["@antelopejs/api"],
      },
      config: {},
    },
    "file-storage-local": {
      source: {
        type: "package",
        package: "@antelopejs/file-storage-local",
        version: STACK_MODULES["@antelopejs/file-storage-local"],
      },
    },
    nodemailer: {
      source: {
        type: "package",
        package: "@antelopejs/nodemailer",
        version: STACK_MODULES["@antelopejs/nodemailer"],
      },
      config: {
        host: LOCAL_HOST,
        port: UNUSED_SMTP_PORT,
        secure: false,
        defaults: { from: TEST_SENDER },
      },
    },
  },
  test: {
    folder: process.env.DMS_MEDIA_TEST_DIR ?? "dist/test",
    async setup() {
      const apiPort = await findFreePort();
      const apiBaseUrl = `http://127.0.0.1:${apiPort}`;
      mongod = await MongoMemoryReplSet.create({
        replSet: { count: 1 },
        binary: { version: MONGO_BINARY_VERSION },
      });
      storageDir = await mkdtemp(join(tmpdir(), "dms-media-test-storage-"));

      const mongoUrl = mongod.getUri();
      process.env.TEST_STORAGE_DIR = storageDir;
      process.env.TEST_API_BASE_URL = apiBaseUrl;
      process.env.DMS_SETUP_TOKEN = SETUP_TOKEN;

      return {
        modules: {
          dms: {
            config: {
              /**
               * No frontend server runs here: the dashboard URL is the API,
               * whose paths the front proxy serves unchanged.
               */
              clientBaseUrl: apiBaseUrl,
            },
          },
          api: {
            config: {
              servers: [{ protocol: "http", host: LOCAL_HOST, port: apiPort }],
              publicBaseUrl: apiBaseUrl,
            },
          },
          mongodb: {
            config: { url: mongoUrl, database: "dms-media-test" },
          },
          "file-storage-local": {
            config: {
              storagePath: storageDir,
              baseUrl: apiBaseUrl,
              defaultVisibility: "private",
            },
          },
        },
      };
    },
    async cleanup() {
      try {
        if (mongod) await mongod.stop();
      } finally {
        if (storageDir) await rm(storageDir, { recursive: true, force: true });
      }
    },
  },
});
