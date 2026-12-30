# 0004: Publish to Cloudflare Workers from CI

- Status: Accepted
- Date: 2026-12-30
- Supersedes: [0003](0003-publish-to-github-pages-from-ci.md)
- Superseded by: None
- Status note: The notice release was published to the old address on December 30, 2026, in
  [run 52804602668](https://github.com/wintermuted/pixel-art-builder/actions/runs/52804602668)
  (Pages deployment 8965395748). The old address stops serving the app on March 30, 2027, and the
  Pages deploy has since been deleted, so nothing else publishes there. Retiring the old address
  after the 90 days, under "The old address serves the app with a notice for 90 days", is still
  to come in [#19](https://github.com/wintermuted/pixel-art-builder/issues/19).

## Context

[0003](0003-publish-to-github-pages-from-ci.md) published the app to GitHub Pages at
`https://wintermuted.github.io/pixel-art-builder/` from the `CI` workflow, with the WCAG checks
badge in the same build. The app is fully client-side: artwork lives in the browser's storage, and
the Copilot canvas runs only locally.

Google Safe Browsing flagged `wintermuted.github.io` as phishing
([wintermuted/corpo#403](https://github.com/wintermuted/corpo/issues/403)). Every app on that
host shares its origin, so they share the flag. The owner decided to move every app off it
([wintermuted/corpo#407](https://github.com/wintermuted/corpo/issues/407)). corpo's
[ADR 0008](https://github.com/wintermuted/corpo/blob/main/docs/adr/0008-host-each-app-on-cloudflare-workers-with-one-shared-deploy-token.md),
which supersedes its ADR 0007, hosts each app as its own Cloudflare Worker at a subdomain of
`jnyeholt.io`, deployed from GitHub Actions with one Cloudflare token that the app repositories
share. Its [hosting runbook](https://github.com/wintermuted/corpo/blob/main/hosting/README.md)
gives the steps.

pixel-art-builder moved in [#19](https://github.com/wintermuted/pixel-art-builder/issues/19),
under Feature [#16](https://github.com/wintermuted/pixel-art-builder/issues/16):

- [#25](https://github.com/wintermuted/pixel-art-builder/pull/25) made the build take its address
  from one setting, `SITE_URL`, and work at a domain's root or under any path.
- [#26](https://github.com/wintermuted/pixel-art-builder/pull/26) added "Back up all data" and
  "Restore from backup", because browser storage belongs to an origin and artwork doesn't follow
  the app to a new address.
- [#27](https://github.com/wintermuted/pixel-art-builder/pull/27) added the Worker's
  configuration from corpo's template, and a 404 page.
- [#28](https://github.com/wintermuted/pixel-art-builder/pull/28) deployed it from CI and stopped
  deploying pushes to Pages.

It went live at `https://pixel-art-builder.jnyeholt.io/` on December 30, 2026, in run
[52684732543](https://github.com/wintermuted/pixel-art-builder/actions/runs/52684732543), and the
runbook's checks passed there, including a backup made at the old address restoring at the new
one.

## Decision

We will keep shipping the app as a static site, with no app server, accounts or backend, and
host it as a static Cloudflare Worker at `https://pixel-art-builder.jnyeholt.io/`, adopting
corpo's ADR 0008. CI still builds, checks and publishes it, with its WCAG checks badge.

- **What's served.** The `site` job in [`ci.yml`](../../.github/workflows/ci.yml) assembles
  `site/` from the `quality` job's build and the page scans' `badges/accessibility.json`, on pull
  requests and pushes. If the scans wrote no badge, it writes a failing one.
  [`wrangler.jsonc`](../../wrangler.jsonc) serves that folder with no Worker script, at the custom
  domain only (`"workers_dev": false`) and with no previews (`"preview_urls": false`). The app
  has no path routes, so any other path is a missing page, which gets `404.html` with a 404 status
  (`"not_found_handling": "404-page"`).
  [`apps/pixel-art-builder/public/_headers`](../../apps/pixel-art-builder/public/_headers) sets
  ADR 0008's baseline security headers.
- **One address for every build.** The `quality` job builds with
  `SITE_URL=https://pixel-art-builder.jnyeholt.io/`, on pull requests too, so CI checks the build
  production gets. The site's URLs stay relative, so the same build works at a domain's root and
  under any path. The browser checks build without `SITE_URL`: the page scans at a domain's root
  and the pseudo-locale checks under a path.
- **Production deploys from CI.** On a push to `main`, the `cloudflare` job deploys the `site`
  artifact with Wrangler. It skips itself when its commit is no longer `main`'s head or its run
  has a later attempt, so an older run never replaces a newer deploy. The `cloudflare-health` job
  then checks the home page, the badge and the 404 page without the token. The `CI` job, the one
  required check, needs every other job, so a failed deploy fails `main`'s CI.
- **The token stays away from untrusted code.** The Cloudflare token and account ID are in the
  `cloudflare` environment, which only `main` can use. The `cloudflare` job is the only job that
  uses it, and it runs only Wrangler, at the version the lockfile pins, on the artifact CI built:
  no `npm ci`, no repository scripts and no pull request code, and never on `pull_request`.
  [`tools/cloudflare-deploy.test.mjs`](../../tools/cloudflare-deploy.test.mjs) checks these
  rules.
- **Artwork stays in the browser.** As before, saved artwork, drafts, view settings, themes and
  the language stay in the browser's `localStorage`. They leave the device only when someone
  exports an artwork or backs everything up. A backup is one file in the shared
  `{app, schemaVersion, exportedAt, data}` format, which restores in another browser or at another
  address.
- **The old address serves the app with a notice for 90 days,** as ADR 0008's decision 6 says for
  apps with saved data. The last release at `https://wintermuted.github.io/pixel-art-builder/` is
  built once for that address, by a manual run of the `pages` job. It shows a notice that links to
  the new address and asks people to back up there and restore here. It's a link they choose,
  with no automatic redirect. Nothing else deploys to Pages. After the 90 days, the old address
  becomes a notice page. The app has no service worker, so nothing at the old address needs
  unregistering.

## Alternatives considered

corpo's ADR 0008 weighs the alternatives for every app: Workers Builds, a separate Cloudflare
account, a token per repository, `jnyeholt.dev`, GitHub Pages with a custom domain, Netlify, one
host with a path per app, Cloudflare Pages, and previews on a `jnyeholt.io` subdomain.

- **Moving artwork automatically.** The two addresses are different origins, so the new one can't
  read the old one's storage. Sending artwork between them would need a server or a link that
  carries it, which a client-side app rules out. A backup file the person moves keeps the artwork
  on their device.
- **Pull request previews.** ADR 0008 lets an app add previews on `workers.dev`. This app had
  none on Pages, so it adds none: CI builds each pull request for production's address and checks
  it at a domain's root and under a path instead.

## Consequences

- The app no longer shares `wintermuted.github.io`'s origin or its Safe Browsing flag. A flag on
  `pixel-art-builder.jnyeholt.io` would block it, and ADR 0008's decision 7 says what to do then,
  starting with removing the Worker's custom domain.
- There's now a hosting account and a long-lived, account-wide token shared with the other app
  repositories. Review any change to a job that uses the `cloudflare` environment against the
  token rules above. Rolling back a bad deploy happens in Cloudflare (the Worker's
  **Deployments** tab, or `npx wrangler rollback`), followed by a fix on `main`
  ([runbook](https://github.com/wintermuted/corpo/blob/main/hosting/README.md#rollback)).
- Artwork made at the old address stays there. Each person has to back it up and restore it at
  the new address, and artwork that isn't moved before the old address retires is lost.
- Pages stays on, with GitHub Actions as its source, to serve the notice release and then the
  notice page.
- The badge is published with the site it describes, so the README and the
  [accessibility statement](../accessibility.md) read it from
  `https://pixel-art-builder.jnyeholt.io/badges/`.
- Cloudflare can change the pages it serves. It currently adds its Web Analytics script to them,
  which isn't in the build CI checks. Whether that stays is the owner's decision in
  [wintermuted/corpo#446](https://github.com/wintermuted/corpo/issues/446).
- Adding anything that needs a server, such as accounts, sync or hosted model calls, needs a new
  ADR that supersedes this one.
