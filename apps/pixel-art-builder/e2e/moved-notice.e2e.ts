// Checks the old GitHub Pages address's last release, which playwright.moved.config.ts builds and
// serves under the old address's path: the notice that the app has moved, its backup button, the
// page's canonical URL, and the notice's accessibility in both themes, both pseudo-locales and
// at 320 CSS pixels wide. Run with `npm run e2e`.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { expectPseudoLocalized, type PseudoLocale } from '../../../tools/i18n/pseudo-locale-page';
import { createPixelDocument, serializePixelDocument } from '../src/domain/document';
import { ALLOWED_TEXT } from './allowedText';
import { MOVED } from './movedRelease';

/** The axe-core tags for every WCAG 2.0, 2.1 and 2.2 Level A and AA success criterion. */
const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The notice's name, from its headline. */
const HEADLINE = 'Pixel Art Builder has moved to pixel-art-builder.jnyeholt.io.';

/** An artwork saved at the old address, which a backup must hold. */
const artwork = createPixelDocument({ id: 'moved-000001', name: 'Moved cat', width: 2, height: 2 });

/** Opens the editor at the old address and returns its notice. */
async function openNotice(page: Page) {
  await page.goto('./', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Pixel Art Builder', level: 1 }).waitFor();
  return page.getByRole('complementary', { name: HEADLINE });
}

/** Runs axe on the page and fails with each WCAG 2.2 AA violation it finds. */
async function expectNoViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
  expect(
    violations.map(({ id, help, nodes }) => `${id}: ${help} (${nodes.map((n) => n.target)})`),
  ).toEqual([]);
}

test('the notice links to the new address before everything else, and never redirects', async ({
  page,
  baseURL,
}) => {
  const notice = await openNotice(page);

  await expect(notice).toContainText('This address stops serving the app on March 30, 2027.');
  const link = notice.getByRole('link', { name: 'pixel-art-builder.jnyeholt.io' });
  await expect(link).toHaveAttribute('href', MOVED.to);
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(page.locator('meta[http-equiv="refresh" i]')).toHaveCount(0);
  await page.waitForTimeout(1000);
  await expect(page).toHaveURL(baseURL!);
});

test('the page names the new address as its canonical URL and og:url', async ({ page }) => {
  await openNotice(page);

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', MOVED.to);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', MOVED.to);
});

test('the asset credits page shows the notice too', async ({ page }) => {
  await openNotice(page);
  await page.getByRole('button', { name: 'Asset credits' }).click();

  await page.getByRole('button', { name: 'Back to editor' }).waitFor();
  await expect(page.getByRole('complementary', { name: HEADLINE })).toBeVisible();
});

test('the backup button downloads the artwork saved at the old address', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [
      `pixel-art:v1:doc:${artwork.id}`,
      `{"revision":"r1","document":${serializePixelDocument(artwork)}}`,
    ],
  );
  const notice = await openNotice(page);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    notice.getByRole('button', { name: 'Back up your artwork' }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(
    /^pixel-art-builder-backup-\d{4}-\d{2}-\d{2}\.json$/,
  );
  const file = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(file).toMatchObject({ app: 'pixel-art-builder', schemaVersion: 1 });
  expect(file.data.artworks).toContainEqual({ revision: 'r1', document: artwork });
  await expect(notice.getByRole('status')).toHaveText(
    `Backup downloaded as ${download.suggestedFilename()}.`,
  );
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the notice has no WCAG 2.2 AA violations in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const notice = await openNotice(page);
    await notice.getByRole('button', { name: 'Back up your artwork' }).click();
    await expect(notice.getByRole('status')).not.toBeEmpty();

    await expectNoViolations(page);
  });
}

test('the notice fits a 320 CSS pixel wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const notice = await openNotice(page);

  const { left, right, scrollWidth, clientWidth } = await notice.evaluate((element) => ({
    ...element.getBoundingClientRect().toJSON(),
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  expect(left).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(320);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

for (const locale of ['en-XA', 'en-Arab'] as PseudoLocale[]) {
  test(`the notice works in ${locale}`, async ({ page }) => {
    await expectPseudoLocalized(page, './', {
      locale,
      allow: ALLOWED_TEXT,
      ready: async (readyPage) => {
        await readyPage.getByRole('heading', { level: 1 }).waitFor();
        await readyPage.waitForLoadState('networkidle');
        const notice = readyPage.locator('.pixel-moved-notice');
        await notice.getByRole('button').click();
        await expect(notice.getByRole('status')).not.toBeEmpty();
      },
    });
  });
}
