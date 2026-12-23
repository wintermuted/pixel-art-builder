# Pixel Art Builder

Browser editor for small, transparent pixel art and animations (Vite, React 19, Wintermuted UI),
also served as a worktree-local Copilot canvas by `.github/extensions/pixel-art-builder/`. Nx
workspace with npm workspaces. See [README.md](../README.md) and the
[app README](../apps/pixel-art-builder/README.md) for features and formats.

## Layout

- `apps/pixel-art-builder` (`@pixel-art-builder/app`): `src/domain/` (pure document model,
  validation, history, PNG/GIF encoders; no React), `src/storage/` and `src/canvas/` (browser and
  canvas `ArtworkStore`s), `src/editor/` (React UI), `src/i18n/` (catalogs and error/message
  helpers), `canvas-server/` (Node backend for the Copilot canvas) and `e2e/` (Playwright).
- `packages/canvas` (`@pixel-art-builder/canvas`): pure canvas geometry and drawing helpers.
- `packages/i18n` (`@pixel-art-builder/i18n`): the i18next setup, formatters and pseudo-locales.
- Import packages by name, never by relative path. Packages never import the app, and
  `packages/canvas` imports nothing from React. See
  [ADR 0002](../docs/adr/0002-nx-workspace-with-app-and-local-packages.md).

## Commands

- Install: `npm ci` (Node.js 26, `.nvmrc`).
- Run: `npm run dev`.
- One test file: `npx nx run @pixel-art-builder/app:test -- src/domain/png.spec.ts`.
- One project's tests: `npx nx run @pixel-art-builder/canvas:test`.
- Browser checks: `npm run e2e` (run `npx playwright install chromium` once).

## Conventions

- Prefer pure functions; never mutate inputs (documents, frames, pixels).
- Use explicit return types, interfaces for object shapes, and no `any` outside tests.
- Keep source and test files at 500 lines or fewer (Oxlint `max-lines`); split by
  responsibility. Never add exemptions or suppressions.
- Generic components come from `@wintermuted/ui-react`, styled by the single
  `@wintermuted/ui-theme/index.css` import. Prefer theme classes over custom CSS.
- Never change the stored document `format` identifier; saved artwork depends on it.
- Keep Vite `server.fs.allow` limited to the app's and packages' source; the repository root
  holds the canvas's `pixel-art/` artwork, which must never be served over HTTP.

<!-- Begin ADR instruction snippet -->

## Architecture Decision Records

This repository records significant architecture decisions as ADRs in `docs/adr/`, following the [wintermuted ADR standard](https://github.com/wintermuted/corpo/blob/main/adr/STANDARD.md).

- Before making an architectural change, read `docs/adr/README.md` and the relevant ADRs. Follow decisions with status `Accepted`. If a change would contradict an accepted ADR, say so and propose a superseding ADR instead of silently diverging.
- Propose a new ADR, in the same pull request as the change, when the change:
  - introduces a new runtime, infrastructure or hosting choice;
  - changes the data ownership or persistence model;
  - changes authentication, authorization or trust boundaries;
  - changes package or module boundaries;
  - adopts or removes a significant dependency or framework;
  - is otherwise expensive to reverse.
- Routine refactors, bug fixes, dependency version bumps and per-feature plans do not need an ADR.
- To write an ADR, copy `docs/adr/template.md` if this repository has one, otherwise the [corpo ADR template](https://github.com/wintermuted/corpo/blob/main/adr/template.md), to `docs/adr/NNNN-kebab-case-title.md` using the next unused four-digit number, and add it to the index in `docs/adr/README.md`. Set `Status: Proposed` unless the repository owner has already made the decision, in which case use `Accepted`. Proposed ADRs are not in force.
- Use the four statuses only (`Proposed`, `Accepted`, `Superseded`, `Deprecated`); put extra detail such as partial implementation in an optional `Status note:` bullet. `Status note` and repository-specific metadata bullets may be updated on accepted ADRs without changing `Date`.
- Link to ADR files or headings, not line anchors such as `#L13`.
- Do not rewrite accepted ADRs. To change direction, add a new ADR that supersedes the old one, and update the old ADR's `Status`, `Date` and `Superseded by` metadata and the index.
- Exception: when conforming existing ADRs to the standard during adoption, you may change their location, file name, title format, metadata and section order, but never the decision text, and keep their original `Date`. See [Conforming existing ADRs](https://github.com/wintermuted/corpo/blob/main/adr/STANDARD.md#conforming-existing-adrs).

<!-- End ADR instruction snippet -->

<!-- Begin JSDoc instruction snippet -->

## Doc comments

This repository documents its TypeScript code with JSDoc comments, following the [wintermuted JSDoc standard](https://github.com/wintermuted/corpo/blob/main/jsdoc/STANDARD.md). When you add or change TypeScript code, write or update the doc comments for the declarations you add or change, in the same change.

- Document every module-level function, class, interface, type alias and enum, exported or not; every exported constant; and every non-private member of those classes, interfaces and object types. Functions include arrow functions assigned to constants.
- Comments are not required for tests, stories, config files, `.d.ts` files, generated code, private class members, nested functions, inline callbacks and inline object types. JavaScript files are out of scope.
- Use `/** */` comments with no `{type}` annotations. TypeScript already has the types.
- Start with a one-sentence summary that ends with a period. Use a verb phrase for functions, methods, hooks and components ("Returns ...", "Creates ...", "Shows ..."), and a noun phrase for classes, types, constants and properties ("The ..."). Start booleans with "Whether" and callbacks with "Called when". Don't start with the name, "This function" or "Helper".
- Say what the declaration is for and what the signature doesn't show: units, valid ranges, special values such as `undefined`, side effects and errors. Don't repeat the name or the type, describe the implementation, or mention tickets or history. When the summary says everything, stop there.
- Tags, in this order:
  - `@param name - Description.` when a parameter has something its name and type don't show. If you write one, write one for every parameter, in order. Don't write one for a destructured parameter.
  - `@returns Description.` when the summary doesn't say what is returned or misses cases. Never for `void` or React components.
  - ``@throws `ErrorClass` if condition.`` for each error the function throws itself.
  - `@default value` only on a React component prop whose default the repository's documentation tooling reads, in addition to "Defaults to ..." in the description.
  - `@example` only when the way to call it isn't obvious.
  - `@deprecated Use {@link Replacement} instead.` on anything callers should stop using.
  - Don't use `@type`, `@typedef`, `@property`, `@template` or other tags that repeat what TypeScript knows. Write defaults as "Defaults to ..." in the description.
- Overloads: comment each overload signature, not the implementation.
- React: comment the component with what the user sees or can do, and document every prop on its props type. Don't write `@param props` or `@returns` on a component.
- Existing comments: keep accurate ones, fix wrong or out-of-date ones, and remove `{type}` annotations.
- When the task is to add doc comments to existing code, change comments only: no code changes, renames or formatting changes. Mention any bugs you find in the pull request description instead of fixing them.
- Check the files you changed with `npx oxlint -c .oxlintrc.jsdoc.json -A all <path>`, or `npx eslint -c eslint.jsdoc.config.js <path>` in repositories that lint with ESLint, and add any missing comments it reports.

<!-- End JSDoc instruction snippet -->

<!-- Begin accessibility instruction snippet -->

## Accessibility

This repo follows the wintermuted accessibility standard: WCAG 2.2 Level AA, described in `accessibility/STANDARD.md` in wintermuted/corpo.

- Keep the shared accessibility lint config (`.oxlintrc.a11y.json`, or `eslint.a11y.config.js` in ESLint repos) identical to the corpo copy. Put repo-specific component mappings and rule options in this repo's own lint config.
- Don't turn off a jsx-a11y rule, a Storybook a11y test or an axe rule to make CI pass. Fix the barrier, or scope the exclusion as narrowly as possible with a reason and a link to an issue labeled `a11y`.
- Give every new page a Playwright axe check. Where this repo has Storybook, give every new component a story so the a11y addon tests it.
- Passing the automated checks doesn't prove a page is accessible. Before a public release, still check keyboard-only use, a screen reader, 200% zoom and 320px reflow, reduced motion, and contrast in every theme.
- Keep the accessibility statement, `docs/accessibility.md`, current: update it in the pull request that changes what the checks cover, fixes a known limitation or records a manual check, and list each open `a11y` issue under Known limitations. Don't call this app "WCAG compliant" or "conformant", and don't add a conformance claim or the W3C conformance logo, unless the owner asks and the standard's rule for conformance claims is met.

<!-- End accessibility instruction snippet -->

<!-- Begin agent instructions instruction snippet -->

## Agent instructions

This repository's agent instructions follow the [wintermuted agent instructions standard](https://github.com/wintermuted/corpo/blob/main/agent-instructions/STANDARD.md). When you change them:

- Put guidance for the whole repository in the repository-wide instructions file, and rules for one part of it in `.github/instructions/<area>.instructions.md` with an `applyTo` glob. Don't add instruction files in subfolders.
- Say each rule once. Check the other instruction files, skills and linked docs first, and link to what's there instead of repeating it.
- Run any command you add or change, and fix or remove guidance that's out of date.
- Don't change the text between a corpo snippet's Begin and End markers. Put repository additions after the End marker.
- Don't run live agent evals (the eval runner's `compare` command) or anything else that spends Copilot quota; the owner runs them. You may change the tasks, graders and labels in `evals/`. Run the repository's grader tests after changing them, and never edit a committed report.

<!-- End agent instructions instruction snippet -->

<!-- Begin internationalization instruction snippet -->

## Internationalization

This repo follows the wintermuted internationalization standard, described in `i18n/STANDARD.md` in wintermuted/corpo. Its Adoption notes list problems other repos ran into, each with its fix. The app is ready to translate: English is the source locale, and every language is a catalog.

- Put all user-facing text in the i18next catalog and render it with `t()` or `<Trans>`. That includes text in JSX, the `alt`, `aria-*`, `label`, `placeholder` and `title` attributes, the page title, toasts and error messages. Use interpolation (`"Signed in as {{name}}"`), never concatenation, and plural keys (`_one`, `_other`) with `count`.
- Add every new key to the English catalog. Give every other language the same keys and the plural forms `Intl.PluralRules` lists for it.
- Format dates, times, numbers, currency, units, lists and relative times with `Intl` and the active locale. Never call `toLocale*String()` without a locale or hard-code `en-US`, and label a place's time with its time zone. The pseudo-locales show `20.12.2026` and `1’234.5`, so `12/20/2026` or `1,234.5` there means the active locale wasn't used. Use locale-independent formats, such as `toISOString()`, for CSV, URLs, APIs and logs.
- Use CSS logical properties (`margin-inline-start`, `inset-inline-end`) instead of `left` and `right`, and mirror icons that point in a direction with a `[dir="rtl"]` selector, not `:dir()`, which CSS minifiers can rewrite so it misses `en-Arab`. Don't give text containers fixed widths.
- APIs return error codes, and the UI turns each one into a message.
- Keep the copied files unchanged: `.oxlintrc.i18n.json` (or `eslint.i18n.config.js`), `tools/i18n-plugin.mjs`, `.stylelintrc.i18n.json`, `pseudo-locale.ts`, `catalog-check.ts` and `pseudo-locale-page.ts`. Don't turn off a lint or Stylelint rule, skip a pseudo-locale page check, or add text to the helper's `allow` list to make CI pass. Fix the code, or add the narrowest exception, with a reason and a link to an issue labeled `i18n`. Mark text that's never translated, such as a product name or user input, with `translate="no"`.
- Detect the language from `?lng=`, then the reader's saved pick, then the browser's language. Save a language only from the app's language picker; keep the detector's `caches: []`. Keep `<html lang>` and `dir` in step with the language the app shows.
- Give every new page a Playwright check in both pseudo-locales, `en-XA` and `en-Arab`. Look at new UI with `?lng=en-XA` and `?lng=en-Arab` for clipped text and layouts that don't mirror. Make sure each checked route reaches the real page, not an error page or a fallback: give the test server what the page needs, and wait in `ready` for something only that page shows.
- For a name or other user data inside an accessible label, use visually hidden `<Trans>` text with the name in a `translate="no"` span. Where the label has to be an attribute, such as `alt` or `title`, interpolate the name with `t()`, which the page check skips. Don't add the name to `allow`.

<!-- End internationalization instruction snippet -->

In this repository the i18next setup is `@pixel-art-builder/i18n` (`packages/i18n`), and the app's catalogs are in `apps/pixel-art-builder/src/i18n/locales`. The copied files are `.oxlintrc.i18n.json`, `.stylelintrc.i18n.json`, `tools/i18n-plugin.mjs`, `packages/i18n/src/pseudo-locale.ts` and `tools/i18n/`. New views and dialogs go in `apps/pixel-art-builder/e2e/a11y.e2e.ts` and `apps/pixel-art-builder/e2e/pseudo-locale.e2e.ts`. [docs/internationalization.md](../docs/internationalization.md) has the rest.

## Testing and validation

Tests use Vitest and React Testing Library, colocated as `*.spec.ts(x)`, with `describe`/`test`
and `toStrictEqual()` for objects. Add focused tests for behavior you change and run only the
affected file or project once. CI runs lint, format, typecheck, tests, build and the browser
checks on every pull request. Do not use watch mode in automation.

After any `npm install` or dependency change, run `npm run lockfile:normalize` before committing;
CI rejects lockfiles that resolve from any registry other than npmjs.org.
