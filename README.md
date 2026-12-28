<a href="https://github.com/AntelopeJS/dms"><img data-illustration src="./.github/readme/strip.svg" width="100%" alt="DMS MEDIA LIBRARY: part of AntelopeJS DMS, the open-source back office. A glowing button reads Star AntelopeJS DMS."></a>

<div align="center">

# `@antelopejs/dms-media`

<a href="https://www.npmjs.com/package/@antelopejs/dms-media"><img data-illustration alt="npm" src="https://img.shields.io/npm/v/@antelopejs/dms-media?style=for-the-badge&labelColor=000000&color=000000"></a> <a href="./LICENSE"><img data-illustration alt="License" src="https://img.shields.io/npm/l/@antelopejs/dms-media?style=for-the-badge&labelColor=000000&color=000000"></a> <a href="https://discord.gg/g4pFt6eXqu"><img data-illustration alt="Discord" src="https://img.shields.io/badge/Discord-18181B?logo=discord&style=for-the-badge&color=000000"></a> <a href="https://dms.antelopejs.com/docs/modules/media"><img data-illustration alt="Documentation" src="https://img.shields.io/badge/Docs-18181B?style=for-the-badge&color=000000"></a> <a href="https://github.com/AntelopeJS/dms"><img data-illustration alt="Star AntelopeJS DMS" src="https://img.shields.io/github/stars/AntelopeJS/dms?label=Star%20AntelopeJS%20DMS&style=for-the-badge&labelColor=000000&color=000000&logo=github"></a>

**Upload and organise your images and files in folders with their own permissions, with image sizes and light editing.**

[Try it in the live demo](https://dms-demo.antelopejs.com/modules/media) · [Documentation](https://dms.antelopejs.com/docs/modules/media) · [All modules](https://github.com/AntelopeJS/dms#modules)

</div>

![The Media library of the Helio demo: views and folders on the left, the six top-level folders in the middle](./packages/dms-media/docs/images/captures/library.webp)

## What it does

- Organises images, videos and documents in a Finder-style explorer, with smart views, search, drag and drop and bulk actions.
- Uploads files straight to the project's file storage and delivers them from stable `/media/<id>/<name>` URLs.
- Renders named image sizes on first request, with crop and rotation that can revert to the original.
- Applies per-folder rights built on the DMS permissions and roles.
- Adds an `AssetType` form field, from [`@antelopejs/interface-dms-media`](./packages/interface-dms-media), that opens the library as a picker on your pages.
- Lets a project ship folders and files as code with `EnsureMediaFolder` and `ImportMediaAsset`, created once and never overwriting what members changed.

## Install

Run the AntelopeJS CLI from the root of a project that already loads `@antelopejs/dms` and a file storage module:

```bash
ajs project modules add @antelopejs/dms-media
```

## Quick start

Point the module's links at the API's public URL, and allow the dashboard's origin, since the browser uploads straight to the storage:

```ts fragment
// antelope.config.ts
"dms-media": {
  source: { type: "package", package: "@antelopejs/dms-media", version: "~0.16.0" },
  config: {
    publicBaseUrl: "${@api.API_PUBLIC_BASE_URL}",
  },
},
api: {
  config: {
    cors: { allowedOrigins: ["https://dms.example.com"] },
  },
},
```

Restart the backend, then the frontend, and open **Modules › Media** (`/modules/media/overview`). To let members pick files from your own pages, add an asset field:

```ts fragment
import { AssetType } from "@antelopejs/interface-dms-media";

new AssetType({
  mimetypes: ["image/*"],
  binding: {
    id: "articles.cover",
    folderName: "Article covers",
    permissionsFromPage: ArticlesPage,
  },
});
```

## Compatibility

The module also needs a DMS backend in a release that implements the `@antelopejs/interface-dms` range in the [module README compatibility block](packages/dms-media/README.md#compatibility), and the `@antelopejs/dms-frontend` renderer in the range its frontend module declares in `engines["@antelopejs/dms-frontend"]` of `packages/dms-media/frontend-vue/package.json`. The `ajs dms` CLI refuses to build it with a renderer outside that range.

- File storage: an `@antelopejs/interface-file-storage` implementation, such as `@antelopejs/file-storage-local`.

## Packages

| Package                                                                                            | Directory                                                        | Role                                                                                      |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| [`@antelopejs/dms-media`](https://www.npmjs.com/package/@antelopejs/dms-media)                     | [`packages/dms-media`](./packages/dms-media)                     | The module: library, uploads, delivery, image sizes and editor.                           |
| [`@antelopejs/interface-dms-media`](https://www.npmjs.com/package/@antelopejs/interface-dms-media) | [`packages/interface-dms-media`](./packages/interface-dms-media) | The interface consumers use: the `AssetType` field, folder bindings and declared content. |

## Documentation

- [Introduction and installation](https://dms.antelopejs.com/docs/modules/media/introduction)
- [Configuration](https://dms.antelopejs.com/docs/modules/media/configuration)
- [Library](https://dms.antelopejs.com/docs/modules/media/library)
- [Asset fields](https://dms.antelopejs.com/docs/modules/media/asset-fields)
- [Extending](https://dms.antelopejs.com/docs/modules/media/extending)
- [Troubleshooting](https://dms.antelopejs.com/docs/modules/media/faq)

The guide's sources live in [`packages/dms-media/docs`](./packages/dms-media/docs). The module ships the `dms-media` Claude Code skill in [`packages/dms-media/skills`](./packages/dms-media/skills), declared under `antelopeJs.skills`.

## Contributing

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request. The playground is a project of its own, outside the workspace, and links the interface package from the tree. It connects to MongoDB at `mongodb://localhost:27017` unless `MONGO_URL` is set.

One install from the repository root includes the backend, interface and shipped Vue frontend. The root lockfile covers this workspace. The frontend keeps its own lockfile for standalone consumers. The playground still needs a separate install for local development.

```bash
pnpm install --frozen-lockfile
pnpm --dir packages/dms-media/playground install --frozen-lockfile --ignore-workspace
pnpm dev            # builds the interface, the module and the playground, then starts the backend
pnpm frontend:dev   # dashboard, in a second terminal
pnpm lint
pnpm typecheck
pnpm knip
pnpm test           # frontend unit tests
pnpm --dir packages/dms-media test  # backend unit and integration suites
pnpm test:frontend  # typechecks the frontend layer against the DMS layer
pnpm run checks     # typecheck, lint, format, knip, tests, size, suppressions and sync
```

<details>
<summary>Repository notes</summary>

- The playground's Media demo page (`/media-demo`) holds every kind of `AssetType` picker: a single cover image with a linked folder, a gallery with a maximum, a PDF-only spec sheet, documents in their own linked folder, and a free attachment.
- The frontend entry is `frontend-vue/dms.frontend.ts`. It declares the `DmsMedia` component prefix and registers the blocks of `app/components/*.vue` by file name (`Explorer` is served as `DmsMediaExplorer`). The parts in subfolders are imported by path. `dms.frontend.build.ts` auto-imports `app/composables` and `app/utils`. Use relative imports for module-local files, because the renderer copies the frontend separately from the backend.
- The blocks read the data they render with the DMS's `useApiData`, and the explorer's file listing with `useApiPagedData`. Writes, downloads, the asset field's entries, the dialogs and the image editor's canvas stay `$authFetch` calls in the browser.
- The backend serves the file links (`/media/<id>/<name>`). The module declares `/media/**` as a backend prefix with the session (`backendProxies`), so a private file opens for a signed-in member.
- `release.yml` releases both packages. A dispatch with `preview: true` from `main` or a `work/*` branch publishes a preview of each under the npm dist-tag `next`, and the release train dispatches it once per package for a stable release. Release the interface before the module. `pnpm --dir packages/dms-media test:reload` checks the hot reload of a consumer and of the module in a real project.

</details>

## Part of AntelopeJS DMS

This module installs into [AntelopeJS DMS](https://github.com/AntelopeJS/dms), the open-source back office. Every module adds its pages to the same dashboard, behind the same sign-in and roles.

<!-- antelopejs-dms-modules:start -->

| Module                                                                   | What it adds                                                                                                                              |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [`dms-assistant`](https://github.com/AntelopeJS/dms-assistant)           | An assistant chat in the dashboard and its onboarding, on your own coding agent (Claude Code, Codex, Gemini CLI, Copilot CLI or OpenCode) |
| [`dms-database`](https://github.com/AntelopeJS/dms-database)             | Schemas, relation diagrams, a data browser and a query console                                                                            |
| [`dms-api`](https://github.com/AntelopeJS/dms-api)                       | API health, request logs, per-route statistics and a request tester                                                                       |
| [`dms-automation`](https://github.com/AntelopeJS/dms-automation)         | Node-graph automations on schedules, webhooks and DMS events, with a trace for every run                                                  |
| [`dms-mailing`](https://github.com/AntelopeJS/dms-mailing)               | E-mail templates in a block editor, versions, a send log and delivery metrics                                                             |
| [`dms-lang`](https://github.com/AntelopeJS/dms-lang)                     | Translation coverage, a translation matrix and a translation queue                                                                        |
| [`dms-media`](https://github.com/AntelopeJS/dms-media)                   | A media library with folders, per-folder permissions, image sizes and light editing                                                       |
| [`dms-saas`](https://github.com/AntelopeJS/dms-saas)                     | Self-service sign-up, plans that gate features, and Stripe billing                                                                        |
| [`dms-marketing`](https://github.com/AntelopeJS/dms-marketing)           | Traffic, conversion funnels with A/B splits and click heatmaps, without cookies                                                           |
| [`dms-antelope-cloud`](https://github.com/AntelopeJS/dms-antelope-cloud) | Publishes a project to Antelope Cloud                                                                                                     |
| [`dms-frontend`](https://github.com/AntelopeJS/dms-frontend)             | The `ajs dms` CLI, the Vue renderer and the SDK every frontend module builds on                                                           |

<!-- antelopejs-dms-modules:end -->

## License

[Apache-2.0](./LICENSE)

## Requirements

<!-- antelopejs-docs-node:start -->

This package requires Node.js `>=24`.
<!-- antelopejs-docs-node:end -->
