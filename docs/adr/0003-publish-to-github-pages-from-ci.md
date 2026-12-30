# 0003: Publish to GitHub Pages from CI

- Status: Superseded
- Date: 2026-12-30
- Supersedes: None
- Superseded by: [0004](0004-publish-to-cloudflare-workers-from-ci.md)
- Status note: Since [#17](https://github.com/wintermuted/pixel-art-builder/issues/17), CI no
  longer sets `BASE_PATH=/pixel-art-builder/`. The `quality` job reads the site's address from the
  repository's Pages settings with `actions/configure-pages` and builds with it as `SITE_URL`,
  which gives the build its base path, so the published site keeps the same paths. The browser
  checks build without it: the page scans at a domain's root and the pseudo-locale checks under
  another path, so both kinds of address are tested. Since
  [#19](https://github.com/wintermuted/pixel-art-builder/issues/19)'s configuration change,
  `wrangler.jsonc` and `apps/pixel-art-builder/public/_headers` set up a Cloudflare Worker that
  serves the same static files with no Worker code, as corpo's
  [ADR 0008](https://github.com/wintermuted/corpo/blob/main/docs/adr/0008-host-each-app-on-cloudflare-workers-with-one-shared-deploy-token.md)
  decides. Since [#19](https://github.com/wintermuted/pixel-art-builder/issues/19)'s deploy change,
  CI builds for that Worker's address, `https://pixel-art-builder.jnyeholt.io/`, and each push to
  `main` deploys the `site` job's artifact there, in the `cloudflare` job, which runs only Wrangler.
  The old Pages address keeps its last deploy. Only a manual run on `main` deploys there, in the
  `pages` job, building for the address in the Pages settings.
  [0004](0004-publish-to-cloudflare-workers-from-ci.md) supersedes this ADR: it adopts corpo's
  ADR 0008 for hosting, and keeps the badge in the site CI builds.

## Context

In game-of-life the Pixel Art Builder was never deployed. The wintermuted accessibility standard
asks every repository with a GitHub Pages site to show a WCAG checks badge from an endpoint file
published with the site, and its
[ADR 0006](https://github.com/wintermuted/corpo/blob/main/docs/adr/0006-show-wcag-check-badges-and-accessibility-statements.md)
says how that file must ship with the build it describes. The app is fully client-side: artwork
lives in the browser's storage, and the Copilot canvas runs only locally.

## Decision

We will publish the app to GitHub Pages at `https://wintermuted.github.io/pixel-art-builder/` from
the `CI` workflow:

- Every build and browser check uses `BASE_PATH=/pixel-art-builder/`, so the nested path is
  tested.
- A `site` job, on pull requests and pushes, adds the page scans' `badges/accessibility.json` to
  the production build and uploads it as the Pages artifact. If the scans wrote no badge, it
  writes a failing one.
- A `deploy` job publishes it only on pushes to `main`, in a queued concurrency group, and skips a
  commit that is no longer the head of `main` or a run that has a later attempt.
- The `CI` job, the one required check, needs every other job.

## Alternatives considered

- **No deployment, with a "not set up" badge.** The badge couldn't turn red, and readers couldn't
  try the app.
- **A separate Pages workflow after CI (`workflow_run`).** It works, but splits the badge and the
  build across workflows for no gain in a repository this size.

## Consequences

- Anyone can use the app without cloning it. Artwork stays in each reader's browser.
- The README's WCAG checks badge always describes the live site.
- Pages must stay enabled with GitHub Actions as its source.
