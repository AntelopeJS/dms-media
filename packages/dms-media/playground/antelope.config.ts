import { defineConfig } from "@antelopejs/interface-core/config";

const dmsClientUrl = process.env.DMS_CLIENT_BASE_URL;
const dmsDevClientPort = 3001;
const dmsDevClientOrigins = ["localhost", "127.0.0.1"].map(
  (host) => `http://${host}:${dmsDevClientPort}`,
);

export default defineConfig({
  name: "playground",
  modules: {
    playground: {
      source: {
        type: "local",
        path: ".",
        watchDir: ["src"],
        /** Not `pnpm build`: it starts with `rimraf dist`, and the running module is loaded from dist. */
        reloadCommand: ["pnpm exec tsc -p tsconfig.build.json"],
      },
    },
    "dms-media": {
      source: {
        type: "local",
        path: "..",
        watchDir: ["src"],
        /**
         * One ordered chain: the interface, then the module, then the playground that
         * imports the interface. Separate per-module commands run in parallel and race.
         */
        installCommand: ["pnpm build", "pnpm --dir playground build"],
        /** Not `pnpm build`: it starts with `rimraf dist`, and the running module is loaded from dist. */
        reloadCommand: ["pnpm exec tsc"],
      },
      config: {},
    },
    dms: {
      source: {
        type: "package",
        package: "@antelopejs/dms",
        version: "0.33.0",
      },
      config: {
        apiBaseUrl: "${@api.API_PUBLIC_BASE_URL}",
        homepage: "/welcome",
        auth: {
          jwtSecret: "dev-secret-of-at-least-32-bytes-long",
        },
        meta: {
          title: "AntelopeJS Media",
          description: "AntelopeJS DMS media library playground",
        },
      },
    },
    mongodb: {
      source: {
        type: "package",
        package: "@antelopejs/mongodb",
        version: "~1.10.0",
      },
      config: {
        url: process.env.MONGO_URL ?? "mongodb://localhost:27017",
        database: "playground_dms_media",
      },
      importOverrides: [],
      disabledExports: [],
    },
    "event-store-database": {
      source: {
        type: "package",
        package: "@antelopejs/event-store-database",
        version: "~0.1.0",
      },
    },
    "auth-jwt": {
      source: {
        type: "package",
        package: "@antelopejs/auth-jwt",
        version: "~1.3.0",
      },
      config: {
        secret: "dev-secret-of-at-least-32-bytes-long",
      },
    },
    "file-storage-local": {
      source: {
        type: "package",
        package: "@antelopejs/file-storage-local",
        version: "~0.3.0",
      },
      config: {
        storagePath: ".antelope/file-storage",
        baseUrl: "${@api.API_PUBLIC_BASE_URL}",
        defaultVisibility: "private",
      },
    },
    nodemailer: {
      source: {
        type: "package",
        package: "@antelopejs/nodemailer",
        version: "<0.2.0",
      },
      config: {
        ethereal: true,
      },
    },
    api: {
      source: {
        type: "package",
        package: "@antelopejs/api",
        version: "~1.10.0",
      },
      config: {
        servers: [
          {
            protocol: "http",
            host: "127.0.0.1",
            port: "5010",
          },
        ],
        cors: {
          allowedOrigins: [
            ...dmsDevClientOrigins,
            /^https:\/\/[^/]+\.onamp\.dev$/,
            ...(dmsClientUrl ? [dmsClientUrl] : []),
          ],
        },
      },
    },
  },
});
