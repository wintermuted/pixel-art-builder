# 0003: Publish to GitHub Pages from CI

- Status: Accepted
- Date: 2026-12-22
- Supersedes: None
- Superseded by: None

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
