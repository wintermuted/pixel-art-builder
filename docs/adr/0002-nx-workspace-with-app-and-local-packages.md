# 0002: Nx workspace with the app and two local packages

- Status: Accepted
- Date: 2026-12-22
- Supersedes: None
- Superseded by: None

## Context

The repository started as a single Vite app at its root, extracted from game-of-life's
`packages/pixel-art-app`. That app also needed two pieces of game-of-life's code: the engine-free
canvas helpers from `@game-of-life/ui-grid/canvas` and the shared i18next setup from
`@game-of-life/i18n`. The first version copied them into `src/lib/`. wintermuted repositories
use Nx with npm workspaces, and
[wintermuted/web-app-template](https://github.com/wintermuted/web-app-template) lays them out as
`apps/*` and `packages/*` so that new projects start the same way.

The app's root also mattered for safety: the Copilot canvas keeps artwork in `pixel-art/` at the
repository root, and the Vite dev server must never serve it.

## Decision

We will keep this repository an Nx workspace with npm workspaces:

- `apps/pixel-art-builder` (`@pixel-art-builder/app`): the Vite/React app, its Copilot canvas
  backend (`canvas-server/`) and its Playwright page and pseudo-locale checks (`e2e/`).
- `packages/canvas` (`@pixel-art-builder/canvas`): pure canvas geometry, hit-testing, cell drawing
  and line interpolation. No React or app imports.
- `packages/i18n` (`@pixel-art-builder/i18n`): the i18next setup, formatters and the corpo
  pseudo-locale generator. No app imports.

The app imports the packages only through their names, never by relative path, and the packages
never import the app. Packages export their TypeScript source (`"exports": "./src/index.ts"`), so
there is no library build step. Each project defines its own `typecheck` and `test` scripts, and
the root `lint`, `format:check`, `typecheck`, `test` and `build` scripts run across the workspace.

Both packages started as copies of game-of-life's code and are maintained here independently.

Vite's `server.fs.allow` lists only the app's HTML entries and `src/`, the two packages' `src/`
and `node_modules`, so `pixel-art/` and the rest of the repository stay unreadable over HTTP.

## Alternatives considered

- **Keep a single app at the root.** Simpler, but it differs from every other wintermuted Nx
  repository and gives the copied code no boundary, so app code could grow into it.
- **Depend on game-of-life's packages from npm.** game-of-life doesn't publish them, and
  publishing them would need a release pipeline there for little shared code.
- **Extract the document model into `packages/core`.** Possible later; for now it is used only by
  the app and its canvas backend.

## Consequences

- Contributors and agents find the same layout and commands as in other wintermuted repositories.
- Nx caches `typecheck`, `test` and `build` per project.
- Fixes to the canvas helpers or the i18n setup in game-of-life must be copied by hand if this
  app needs them.
- The canvas extension's server (`.github/extensions/pixel-art-builder/server.mjs`) depends on
  the app's path, `apps/pixel-art-builder`.
