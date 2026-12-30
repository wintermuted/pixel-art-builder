# <img src="apps/pixel-art-builder/src/assets/brand/logo.svg" alt="" width="40" height="40" align="top"> Pixel Art Builder

[![CI](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml)
[![WCAG 2.2 AA checks](https://img.shields.io/endpoint?url=https%3A%2F%2Fwintermuted.github.io%2Fpixel-art-builder%2Fbadges%2Faccessibility.json)](docs/accessibility.md)
[![Manual accessibility check: not yet](https://img.shields.io/badge/manual_check-not_yet-6e7781)](docs/accessibility.md#manual-checks)

A browser editor for small, transparent pixel art and animations, with PNG, GIF and
spritesheet export. It also runs as a Copilot app canvas that saves artwork into the
worktree. Try it at <https://wintermuted.github.io/pixel-art-builder/>.

It was split out of [wintermuted/game-of-life](https://github.com/wintermuted/game-of-life),
with its history.

## Getting started

Use Node.js 26 (`.nvmrc`), then:

```bash
npm ci
npm run dev        # http://localhost:3100
```

## Commands

| Command                                            | What it does                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| `npm run dev`                                      | Start the editor.                                                    |
| `npm run lint`                                     | Oxlint (with the JSDoc, accessibility and i18n rules) and Stylelint. |
| `npm run format:check` / `npm run format`          | Check or apply Oxfmt formatting.                                     |
| `npm run typecheck`                                | Type-check every project.                                            |
| `npm test`                                         | Run every project's Vitest tests.                                    |
| `npm run build`                                    | Build the app into `dist/pixel-art-builder/`.                        |
| `npm run e2e`                                      | Run the axe page scans and pseudo-locale checks with Playwright.     |
| `npx nx run @pixel-art-builder/app:test -- <file>` | Run one test file.                                                   |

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

CI reads the address from the repository's Pages settings with `actions/configure-pages` and
builds with it as `SITE_URL`, so a custom domain or a new address needs no code change. The
browser checks build without it: the page scans serve the app at a domain's root, and the
pseudo-locale checks under `/under/a/path/`.

### Cloudflare Workers

The site is moving to a Cloudflare Worker at `pixel-art-builder.jnyeholt.io`, following corpo's
[ADR 0008](https://github.com/wintermuted/corpo/blob/main/docs/adr/0008-host-each-app-on-cloudflare-workers-with-one-shared-deploy-token.md)
and its [hosting runbook](https://github.com/wintermuted/corpo/blob/main/hosting/README.md).
Until the deploy moves ([#19](https://github.com/wintermuted/pixel-art-builder/issues/19)), CI
still deploys to GitHub Pages. The Worker serves static files only, with no Worker code:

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
to GitHub Pages ([ADR 0003](docs/adr/0003-publish-to-github-pages-from-ci.md)).
