# <img src="apps/pixel-art-builder/src/assets/brand/logo.svg" alt="" width="40" height="40" align="top"> Pixel Art Builder

[![CI](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml)
[![WCAG 2.2 AA checks](https://img.shields.io/endpoint?url=https%3A%2F%2Fpixel-art-builder.jnyeholt.io%2Fbadges%2Faccessibility.json)](docs/accessibility.md)
[![Manual accessibility check: not yet](https://img.shields.io/badge/manual_check-not_yet-6e7781)](docs/accessibility.md#manual-checks)

A browser editor for small, transparent pixel art and animations, with PNG, GIF and
spritesheet export. It also runs as a Copilot app canvas that saves artwork into the
worktree. Try it at <https://pixel-art-builder.jnyeholt.io/>.

It was split out of [wintermuted/game-of-life](https://github.com/wintermuted/game-of-life),
with its history.

## Getting started

Use Node.js 26 (`.nvmrc`), then:

```bash
npm ci
npm run dev        # http://localhost:3100
```

## Commands

| Command                                            | What it does                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `npm run dev`                                      | Start the editor.                                                                                 |
| `npm run lint`                                     | Oxlint (with the JSDoc, accessibility and i18n rules) and Stylelint.                              |
| `npm run format:check` / `npm run format`          | Check or apply Oxfmt formatting.                                                                  |
| `npm run typecheck`                                | Type-check every project.                                                                         |
| `npm test`                                         | Run every project's Vitest tests and the deploy workflow's checks.                                |
| `npm run build`                                    | Build the app into `dist/pixel-art-builder/`.                                                     |
| `npm run e2e`                                      | Run the axe page scans, pseudo-locale checks and the old address's notice checks with Playwright. |
| `npx nx run @pixel-art-builder/app:test -- <file>` | Run one test file.                                                                                |

Run `npx playwright install chromium` once before `npm run e2e`.

## Site address

`npm run build` builds the app for a domain's root. To serve it from another address, give the
build that address in `SITE_URL`, such as `SITE_URL=https://example.com/pixels/ npm run build`.
The build takes its base path from it, here `/pixels/`, and gives link previews the address as
`og:url`. Any other absolute URL the site needs, such as a canonical link, `og:image` or a
sitemap, should come from `SITE_URL` too, through
[`apps/pixel-art-builder/src/build/site.ts`](apps/pixel-art-builder/src/build/site.ts).
`BASE_PATH`, such as `/pixels/`, sets only the path, for a build whose address isn't known. Nx
keys the cached build on both.

CI builds with `SITE_URL=https://pixel-art-builder.jnyeholt.io/`, the address the site deploys to,
on pull requests too, so it checks the build production gets. A manual run on `main` builds for the
old GitHub Pages address instead, which `actions/configure-pages` reads from the repository's Pages
settings. The browser checks build without `SITE_URL`: the page scans serve the app at a domain's
root, and the pseudo-locale checks under `/under/a/path/`.

### Cloudflare Workers

The site is hosted on a Cloudflare Worker at `pixel-art-builder.jnyeholt.io`, as
[ADR 0004](docs/adr/0004-publish-to-cloudflare-workers-from-ci.md) records, following corpo's
[ADR 0008](https://github.com/wintermuted/corpo/blob/main/docs/adr/0008-host-each-app-on-cloudflare-workers-with-one-shared-deploy-token.md)
and its [hosting runbook](https://github.com/wintermuted/corpo/blob/main/hosting/README.md)
([#19](https://github.com/wintermuted/pixel-art-builder/issues/19)). These jobs in
`.github/workflows/ci.yml` deploy it, and
[`tools/cloudflare-deploy.test.mjs`](tools/cloudflare-deploy.test.mjs) checks their rules:

- `cloudflare` deploys each push to `main`, once the `site` job has assembled the site and its
  badge. It holds an account-wide Cloudflare token from the `cloudflare` environment, which only
  `main` can use, so it downloads the `site` artifact and runs only Wrangler, at the version the
  lockfile pins: no `npm ci`, no repository scripts and no pull request code. It skips itself when
  its commit is no longer `main`'s head or its run has a later attempt. To deploy again, re-run
  the latest run on `main`.
- `cloudflare-health` then checks that the home page and the badge load and that a missing page
  returns the 404 page. It has no token.
- `pages` deploys to the old address, `https://wintermuted.github.io/pixel-art-builder/`, only from
  a manual run on `main`, which builds the old address's last release, with the
  [notice](#the-old-addresss-notice) that the app has moved.

Never connect the Worker to Git in Cloudflare (Workers Builds), because it would deploy its own
build over CI's.

The Worker serves static files only, with no Worker code:

- [`wrangler.jsonc`](wrangler.jsonc) serves `site/`, the folder CI's `site` job assembles from
  the build and the WCAG checks badge. It has no pull request previews and no `workers.dev`
  address.
- [`apps/pixel-art-builder/public/_headers`](apps/pixel-art-builder/public/_headers) sets the
  security headers on every response. The build copies it to the site's root, where Cloudflare
  reads it and GitHub Pages serves it as a plain file.
- The build writes a `404.html` from the English catalog, which Cloudflare serves with status
  404 for any address that has no file. The server shows it at the missing page's own address,
  so its link starts at the path in `SITE_URL`, or at `/` without it. Builds other than
  production also write `en-XA/404.html` and `en-Arab/404.html` for the pseudo-locale checks.

To try the Cloudflare setup without a Cloudflare account, build, copy `dist/pixel-art-builder`
to `site/`, and run `npx wrangler dev`, which serves `site/` at <http://localhost:8787/> with
the headers and the 404 page. `npx wrangler deploy --dry-run` checks the configuration without
deploying.

### The old address's notice

The old address keeps serving the editor for 90 days after the move, so people can take their
artwork with them (step 4 of corpo's
[hosting runbook](https://github.com/wintermuted/corpo/blob/main/hosting/README.md#4-turn-the-old-address-into-a-notice)).
Its last release shows a notice above the editor and the asset credits page: Pixel Art Builder
has moved to `pixel-art-builder.jnyeholt.io`, which it links to; artwork stays in this browser, at
this address, so back it up here and restore it there; and the address stops serving the app on
a given day. A button in the notice downloads the same backup as the Library tab's **Back up all
data**. There's no redirect, meta refresh or timer. The page's canonical URL and `og:url` name the
new address, so search engines and link previews prefer it. The Copilot canvas panel never shows
the notice.

Builds show the notice when they set `MOVED_TO`, the new address, and `MOVED_STOP_DATE`, that day
as `YYYY-MM-DD`
([`apps/pixel-art-builder/src/build/site.ts`](apps/pixel-art-builder/src/build/site.ts)). Setting
only one of them, an address that isn't `https` or has a query or fragment, or a date that doesn't
exist fails the build, and Nx keys the cached build on both. Other builds leave the notice out.

Only a manual run on `main` builds the notice, with `MOVED_STOP_DATE` 90 days after the run, and
the `quality` job fails the run unless the build has both settings, the canonical URL and the
`og:url`. The `pages` job then deploys it to the old address, and the `browser` job's checks build
with the notice too, so the badge there describes it. On every run, `playwright.moved.config.ts`
builds the notice release under `/pixel-art-builder/` and checks it. To publish the notice:

```bash
gh workflow run ci.yml --repo wintermuted/pixel-art-builder --ref main
```

## Layout

| Path                     | Project                     | What it holds                                                   |
| ------------------------ | --------------------------- | --------------------------------------------------------------- |
| `apps/pixel-art-builder` | `@pixel-art-builder/app`    | The editor, its Copilot canvas backend and its browser checks.  |
| `packages/canvas`        | `@pixel-art-builder/canvas` | Pure canvas geometry, hit-testing and drawing helpers.          |
| `packages/i18n`          | `@pixel-art-builder/i18n`   | The i18next setup, formatters and pseudo-locales.               |
| `.github/extensions/`    |                             | The Copilot canvas extension that serves the app in a worktree. |

The [app README](apps/pixel-art-builder/README.md) describes the features, the
`.pixel.json` format, storage and the Copilot canvas.

## Documentation

- [Accessibility statement](docs/accessibility.md)
- [Internationalization](docs/internationalization.md)
- [Architecture decisions](docs/adr/README.md)

CI runs on every pull request and ends in one `CI` check. Pushes to `main` publish the app
to [Cloudflare Workers](#cloudflare-workers).
