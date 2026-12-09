# dms-media

## Layout

A pnpm workspace with two published packages. The root holds the tool configs and the CI workflows; the code lives in the packages.

| Path                              | What it is                                                                                                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/dms-media`              | `@antelopejs/dms-media`, the DMS media module: uploads, folders with per-folder permissions, derivatives and image editing                                                                   |
| `packages/dms-media/frontend-vue` | The Vue layer, shipped as source. oxlint and oxfmt cover it like the rest; ESLint adds the template and type-aware rules on `.vue` files. It keeps its own lockfile for standalone consumers |
| `packages/dms-media/playground`   | An AntelopeJS project that runs the module against MongoDB. It is not a workspace package: install it with `--ignore-workspace`                                                              |
| `packages/dms-media/skills`       | Agent skills published with the module                                                                                                                                                       |
| `packages/interface-dms-media`    | `@antelopejs/interface-dms-media`, the interface the module implements: the `AssetType` field, folder bindings and declared content                                                          |

Run a package script from its own directory: `pnpm --dir packages/dms-media <script>`.

## Versioning

- The module implements the interface and names it with a `workspace:` range (`workspace:~` today), so `pnpm pack` writes that range on the interface version and no release hook rewrites it.
- `release.yml` releases both packages: a preview of each on a push to `next`, and one stable package per dispatch of the release train. Release the interface before the module, since the module's floor on the interface must be on npm for the module to install.
- `frontend-vue/package.json` pins the `@antelopejs/dms-frontend` minor it builds against in `engines`. Move it together with the `@antelopejs/dms-frontend` versions in `packages/dms-media/package.json` and `playground/package.json` and the compatibility table in `packages/dms-media/README.md`.
- Both published packages compile to CommonJS in `dist`. Of the root and those two, only the private root sets `"type": "module"`, for its tool configs. `frontend-vue` is ESM source and keeps its own `"type": "module"`.

## What `pnpm run checks` does not run

`pnpm test` runs only the `frontend-vue` unit tests. CI runs the other suites (`test`, `test:exports`, `test:reload`, `test:frontend`, `build`, `check:exports` of the interface) and everything but `knip:all`: run the ones your change touches. `pnpm knip` checks dependencies only; `knip:all` also reports unused files and exports, so confirm each finding before you remove the code.

The documentation check runs in CI only. Its TypeScript project, `packages/interface-dms-media/docs/tsconfig.json`, maps the interface onto `src`, so it needs no build.

## Design lint

`pnpm --dir packages/dms-media/frontend-vue run lint:design` checks the Vue layer against the DMS design system with `@antelopejs/dms-eslint-plugin`. The layer's `lint`, which `pnpm run lint` and `pnpm run checks` run, runs it and `dms-no-suppressions` too.

A design-lint finding is fixed, never recorded: no `eslint-suppressions.json` exists in this repository, and `dms-no-suppressions` fails when one does anywhere in it. Never run `eslint --suppress-all` or `--prune-suppressions`, and never add an `eslint-disable` for a `dms/*` rule.

<!-- antelopejs-guardrails:start -->
<!-- Managed by @antelopejs/tooling-configs. `antelopejs-sync` rewrites everything between these markers; write repository-specific guidance outside them. -->

## Guardrails

CI runs `pnpm run checks` in full on every pull request and reports what failed. The commit hook formats and lints the staged files. Locally, check only what you touched, one test file and not the suite, as the [`verify-changes`](.agents/skills/verify-changes/SKILL.md) skill says.

### Comments

Say it in code: a constraint in a type, a lint rule or a test, a public item's contract in TSDoc. Other comments are lint directives naming their rules, `@ts-expect-error <reason>`, `SAFETY: <reason>` above a type assertion, and license or tool directives. A reason states what the code does now.

### Tests

Each test names the wrong implementation it fails on, or is deleted. Drive behaviour through the public interface. An invariant over many files is a lint rule.

### Review

No tool checks these:

- A type guard checks the nested elements and values it claims.
- A no-upward import rule rejects same-tier peers; probe it with an import.
- A finding only an evasion or a patched internal can trigger goes under Attention and never blocks.

### Suppressions

`guardrails.suppressions.json` caps lint directives, `@ts-expect-error`, `SAFETY:` comments and rules a lint config turns off. Over a cap, fix the code or remove another suppression of that kind; only the operator raises a number. After removing suppressions, run `pnpm run suppressions:update` and commit the file.

<!-- antelopejs-guardrails:end -->
