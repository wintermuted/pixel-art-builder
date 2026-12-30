# Accessibility statement for Pixel Art Builder

[![WCAG 2.2 AA checks](https://img.shields.io/endpoint?url=https%3A%2F%2Fwintermuted.github.io%2Fpixel-art-builder%2Fbadges%2Faccessibility.json)](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml?query=branch%3Amain)
[![Manual accessibility check: not yet](https://img.shields.io/badge/manual_check-not_yet-6e7781)](#manual-checks)

Pixel Art Builder should be usable by everyone, including people who use a keyboard, a screen reader, zoom or reduced motion. This statement says what we check, what we know doesn't work yet and how to tell us about a barrier.

Last updated: December 22, 2026.

## Target

Pixel Art Builder aims to meet the [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/) at Level AA, following the wintermuted accessibility standard. That means every Level A and Level AA success criterion, on every page and in every state you can reach, in the light and dark themes.

## Conformance status

Pixel Art Builder hasn't been evaluated against every WCAG 2.2 Level A and AA success criterion, so we don't claim that it conforms. Its checks are below. Passing them doesn't mean it conforms.

## Automated checks

Every pull request runs these checks, and any violation fails it. The badge at the top shows whether the page scans passed for the build at the old address, `https://wintermuted.github.io/pixel-art-builder/`. Pushes to `main` now deploy to `https://pixel-art-builder.jnyeholt.io/` instead, so until the badge reads from there ([#19](https://github.com/wintermuted/pixel-art-builder/issues/19)), it describes the last build deployed to the old address. [The latest results](https://github.com/wintermuted/pixel-art-builder/actions/workflows/ci.yml?query=branch%3Amain) list each check.

| Check        | What it covers                                                                                                                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static lint  | The standard's 27 jsx-a11y rules, on every `.tsx` file.                                                                                                                                                                                                                                                                                             |
| Pages        | 10 views and dialogs: the editor, the Examples and Combine tabs, an animated example, the New pixel art and spritesheet import dialogs, the asset credits page, the backup restore review and refused-backup message, and the server's 404 page, checked with axe against WCAG 2.2 Level AA in the light and dark themes at 1280 by 720 CSS pixels. |
| Moved notice | The notice in the old address's last release, which says the app has moved: checked with axe in the light and dark themes with its backup message showing, in the `en-XA` and `en-Arab` pseudo-locales, and at 320 CSS pixels wide, on a build served under `/pixel-art-builder/`.                                                                  |

The page scans checked the old address's last release, which shows that notice, so the badge published there with it describes the notice too. Nothing publishes to the old address now, so that badge doesn't change.

The repository has no Storybook, so there is no component layer.

Automated checks find only some barriers. They don't check:

- keyboard-only use, focus order and what a screen reader announces;
- 200% zoom, reflow at 320 CSS pixels wide, text spacing and reduced motion;
- whether names, labels and text alternatives make sense, only that they exist;
- colors drawn on the canvas, such as artwork pixels, the grid and the checkerboard, which axe can't read;
- drawing with a pointer or keyboard, and states the checks don't reach, such as error alerts, the Frames panel with several frames and the Copilot canvas panel (`canvas.html`), which needs Copilot canvas credentials.

## Manual checks

Not done yet.

## Known limitations

None known.

## Tested with

- **Browsers:** Chromium in the automated checks.
- **Themes and modes:** light and dark, with reduced motion.
- **Viewports:** 1280 by 720 CSS pixels, and 320 by 640 for the old address's notice.
- **Assistive technology:** none yet; the manual checks will use NVDA with Firefox and VoiceOver with Safari.

Pixel Art Builder relies on HTML, CSS, JavaScript, WAI-ARIA and the canvas element to work with your browser and assistive technology.

## Report a barrier

If something in Pixel Art Builder stops you from using it, please tell us:

- [Open an issue](https://github.com/wintermuted/pixel-art-builder/issues/new?labels=a11y&title=Accessibility%20barrier%3A%20). Say what you were trying to do, on which page, and which browser and assistive technology you use.

We'll add it to Known limitations and track the fix there.

## For contributors

Run the checks with `npx playwright install chromium` once, then `npm run e2e`. The page scans are in [`apps/pixel-art-builder/e2e/a11y.e2e.ts`](../apps/pixel-art-builder/e2e/a11y.e2e.ts); add every new view or dialog there. The `light` and `dark` Playwright projects run each scan once per theme. There are no exclusions.
