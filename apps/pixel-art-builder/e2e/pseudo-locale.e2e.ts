// Loads each Pixel Art Builder view and dialog in both pseudo-locales and fails on text that
// did not come from a catalog, a wrong <html lang> or dir, and sideways scrolling.
// Run with `npm run e2e`.
import { expect, test, type Page } from '@playwright/test';
import { pseudoLocalizeCatalog, type PseudoLocale } from '@pixel-art-builder/i18n';
import { expectPseudoLocalized } from '../../../tools/i18n/pseudo-locale-page';
import en from '../src/i18n/locales/en';
import { OTHER_APP_BACKUP, RESTORE_BACKUP, chooseBackup } from './backupFiles';

const LOCALES: PseudoLocale[] = ['en-XA', 'en-Arab'];

/**
 * Returns an English message as the pseudo-locale shows it, so a view can be opened by the
 * name it has on screen. Only messages without interpolation can be matched exactly.
 */
function shown(locale: PseudoLocale, pick: (catalog: typeof en) => string): string {
  return pick(pseudoLocalizeCatalog(en, locale));
}

/** The text that may stay English on every view. */
const ALLOWED_TEXT: RegExp[] = [
  // Color codes follow the swatch names in their tooltips.
  /#[0-9a-f]{6}\b/i,
  // Shortcut key names stay as typed in every language (`isKeyboardKey` in i18n/config.ts).
  // The en-Arab text wraps them in bidirectional control characters (U+202A to U+202E), and
  // both pseudo-locales isolate them as interpolated values (U+2066 to U+2069).
  /\([\u202A-\u202E\u2066-\u2069]*(?:Ctrl\+)?(?:Shift\+)?[A-Z][\u202A-\u202E\u2066-\u2069]*\)/,
];

// The dialogs come from `@wintermuted/ui-react`, whose close button has fixed English text
// until the release with `Dialog closeLabel` (wintermuted/wintermuted-ui#169). Tracked in
// https://github.com/wintermuted/wintermuted-ui/issues/166 (label: i18n). Remove these when the
// app passes the translated label.
const DIALOG_TEXT: RegExp[] = [/\bClose dialog\b/, /\bClose\b/];

/** The name of a button or tab, as `shown` gives it. */
function named(page: Page, role: 'button' | 'tab' | 'dialog', name: string) {
  return page.getByRole(role, { name, exact: true });
}

// Each view is reached from the editor with the pointer, like the accessibility check does.
// The canvas panel entry (canvas.html) needs Copilot canvas credentials and cannot be opened
// from a browser on its own.
const VIEWS: {
  name: string;
  open: (page: Page, locale: PseudoLocale) => Promise<void>;
  allow?: RegExp[];
}[] = [
  { name: 'editor', open: async () => {} },
  {
    name: 'examples tab',
    open: (page, locale) =>
      named(
        page,
        'tab',
        shown(locale, (catalog) => catalog.app.tabs.examples),
      ).click(),
  },
  {
    name: 'combine tab',
    open: (page, locale) =>
      named(
        page,
        'tab',
        shown(locale, (catalog) => catalog.app.tabs.combine),
      ).click(),
  },
  {
    name: 'animated example',
    open: async (page, locale) => {
      await named(
        page,
        'tab',
        shown(locale, (catalog) => catalog.app.tabs.examples),
      ).click();
      // Example names are artwork titles, which stay as written in every language.
      await page
        .getByRole('button', { name: /Knight/ })
        .first()
        .click();
    },
  },
  {
    name: 'new artwork dialog',
    allow: DIALOG_TEXT,
    open: async (page, locale) => {
      await named(
        page,
        'button',
        shown(locale, (catalog) => catalog.document.new),
      ).click();
      await named(
        page,
        'dialog',
        shown(locale, (catalog) => catalog.newDocument.title),
      ).waitFor();
    },
  },
  {
    name: 'spritesheet import dialog',
    allow: DIALOG_TEXT,
    open: async (page, locale) => {
      await named(
        page,
        'button',
        shown(locale, (catalog) => catalog.document.import),
      ).click();
      await named(
        page,
        'button',
        shown(locale, (catalog) => catalog.document.importPng),
      ).click();
      await named(
        page,
        'dialog',
        shown(locale, (catalog) => catalog.document.importSheet),
      ).waitFor();
    },
  },
  {
    name: 'asset credits page',
    open: async (page, locale) => {
      await named(
        page,
        'button',
        shown(locale, (catalog) => catalog.app.assetCredits),
      ).click();
      await named(
        page,
        'button',
        shown(locale, (catalog) => catalog.credits.back),
      ).waitFor();
    },
  },
  {
    name: 'backup restore review',
    open: async (page, locale) => {
      await chooseBackup(page, RESTORE_BACKUP);
      await page
        .getByRole('group', { name: shown(locale, (catalog) => catalog.backup.reviewTitle) })
        .waitFor();
    },
  },
  {
    // The other app's name stays as written, inside `translate="no"`.
    name: 'refused backup',
    open: async (page) => {
      await chooseBackup(page, OTHER_APP_BACKUP);
      await page.getByTestId('backup-problem').locator('bdi').waitFor();
    },
  },
];

for (const { name, open, allow = [] } of VIEWS) {
  for (const locale of LOCALES) {
    test(`${name} works in ${locale}`, async ({ page }) => {
      await expectPseudoLocalized(page, './', {
        locale,
        allow: [...ALLOWED_TEXT, ...allow],
        ready: async (readyPage) => {
          await readyPage.getByRole('heading', { level: 1 }).waitFor();
          await readyPage.waitForLoadState('networkidle');
          await open(readyPage, locale);
        },
      });
    });
  }
}

// The build writes the server's 404 page in each pseudo-locale, at `<locale>/404.html`, from the
// English catalog. The server shows it at a missing page's own address, at any depth, so its link
// starts at the path the site is served under.
for (const locale of LOCALES) {
  test(`404 page works in ${locale}`, async ({ page }) => {
    await expectPseudoLocalized(page, `./${locale}/404.html`, { locale });
    await page
      .getByRole('link', { name: shown(locale, (catalog) => catalog.notFound.link) })
      .click();
    await expect(page).toHaveURL(test.info().project.use.baseURL!);
    await page.getByRole('heading', { level: 1 }).waitFor();
  });
}
