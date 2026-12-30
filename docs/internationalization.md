# Internationalization

[Back to README](../README.md)

The Pixel Art Builder follows the wintermuted internationalization standard,
`i18n/STANDARD.md` in [wintermuted/corpo](https://github.com/wintermuted/corpo).
Its catalogs are in
`apps/pixel-art-builder/src/i18n/locales/` and it uses `setupI18n` from
`@pixel-art-builder/i18n` (`packages/i18n`), with a language picker in the
editor and credits headers. The catalogs are split by area (`enSheet`,
`enErrors`, `enMessages`) and typed against English.

- Errors the reader sees are thrown as `PixelArtError(key, values)`. The UI
  translates them with `errorText(t, cause)`; the English `message` comes from
  the `enErrors` catalog, so the domain code, the canvas server and the tests keep
  English text and do not need i18next. That `message` is for logs and the canvas
  server, not the reader, so it writes numbers in a locale-independent way, such as
  `4194304 pixels`, while the editor shows them formatted for the reader.
- Notices, errors and status lines that stay on screen are kept as a `Message`
  from `apps/pixel-art-builder/src/i18n/message.ts` and translated with `messageText(t, message)` when
  they render, so they follow a language switch. A `PixelArtError` behind an error
  stays data too: `causeMessage(cause)` and `failureMessage(result)` turn it into a
  nested message, and the canvas server's draft warning reaches the notice as an
  `{ error }` message. Text with no catalog entry, such as an error from outside
  the editor, is a `{ text }` message shown as it is.
- Artwork names, sample spritesheet names and credits, and the names people give
  frames and artwork are content, like pattern names. They are wrapped in
  `translate="no"` where they appear.
- The file-format validator reports each problem as a key and values, such as
  `docUnknownField` with `{ field }`, in a `PixelDocumentError`. `errorText`
  lists the translated problems, and its English `message` keeps them for logs
  and agents.
- Canvas server errors carry the same `key`, `values` and `problems` beside their
  `code`. The canvas maps them to the catalog and shows
  `canvasError` with the code (or `canvasStatus`) for errors it doesn't know, so
  server English never reaches the panel.
- `ThemeSelect` in `@wintermuted/ui-react` has fixed English labels, so the builder
  uses a small local `ThemeSelect` with translated options.

- Icons that show direction or order, such as undo, redo and moving a frame
  earlier or later, carry the `mirror-in-rtl` class and flip under `dir="rtl"`.
  Media icons such as play keep their orientation, as is usual for transport
  controls.

## Checks

- `npm run lint` runs corpo's `.oxlintrc.i18n.json`: `react/jsx-no-literals` fails on text in JSX
  that isn't in a catalog, and `wintermuted-i18n/active-locale` fails on `Intl` formatters and
  `toLocale*String()` calls without the active locale. Stylelint, with corpo's
  `.stylelintrc.i18n.json`, fails on physical CSS such as `margin-left`.
- Development and test builds call `installPseudoFormats()`, so dates and numbers in `en-XA`
  and `en-Arab` format differently from US English.
- `apps/pixel-art-builder/src/i18n/catalogs.spec.ts` runs corpo's `checkCatalogs` as part of `npm test`.
- `npm run e2e` loads each view and dialog in `en-XA` and `en-Arab`
  (see `apps/pixel-art-builder/e2e/pseudo-locale.e2e.ts`). Views are reached by clicking, so new ones go
  in that spec. Parts of a sentence that are content, such as an artwork name,
  are matched by the value of `{{name}}` in the message. It also loads the server's 404 page,
  which builds other than production write in each pseudo-locale.

## Not covered yet

- `@wintermuted/ui-react` has a fixed English `Dialog` close button label. Until
  [wintermuted/wintermuted-ui#166](https://github.com/wintermuted/wintermuted-ui/issues/166)
  ships, the pseudo-locale pass allows `Close` and `Close dialog` on the two dialog
  views, with that link in the spec.
- File-format validation messages and canvas-server messages are English only.
- The server's 404 page is English only. It's one static page for every address, and the app
  picks its language in the browser. The Spanish catalog has its text for when it can be served.
