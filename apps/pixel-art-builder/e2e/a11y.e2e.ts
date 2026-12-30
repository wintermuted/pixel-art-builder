// Checks each Pixel Art Builder view and dialog against WCAG 2.2 AA with axe. The `light` and
// `dark` Playwright projects run it once per color theme. Run with `npm run e2e`.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { OTHER_APP_BACKUP, RESTORE_BACKUP, chooseBackup } from './backupFiles';

/** The axe-core tags for every WCAG 2.0, 2.1 and 2.2 Level A and AA success criterion. */
const WCAG_22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** One axe violation as returned by `AxeBuilder.analyze`. */
type Violation = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'][number];

/** Formats one axe violation with its failing elements, so a CI log says what to fix. */
function describeViolation(violation: Violation): string {
  const nodes = violation.nodes.map((node) => {
    const summary = node.failureSummary
      ? `\n      ${node.failureSummary.split('\n').join('\n      ')}`
      : '';
    return `    ${node.target.join(' ')}${summary}`;
  });
  return [
    `${violation.id} (${violation.impact}): ${violation.help}`,
    ...nodes,
    `    ${violation.helpUrl}`,
  ].join('\n');
}

// Each view is reached from the editor (index.html) with the pointer, then checked.
// The canvas panel entry (canvas.html) needs Copilot canvas credentials and is not
// reachable from a browser on its own.
const VIEWS: { name: string; open: (page: Page) => Promise<unknown> }[] = [
  { name: 'editor', open: async () => {} },
  {
    name: 'examples tab',
    open: (page) => page.getByRole('tab', { name: 'Examples' }).click(),
  },
  {
    name: 'combine tab',
    open: (page) => page.getByRole('tab', { name: 'Combine' }).click(),
  },
  {
    name: 'animated example',
    open: async (page) => {
      await page.getByRole('tab', { name: 'Examples' }).click();
      await page
        .getByRole('button', { name: /^Open example Knight/ })
        .first()
        .click();
    },
  },
  {
    name: 'new artwork dialog',
    open: async (page) => {
      await page.getByRole('button', { name: 'New', exact: true }).click();
      await page.getByRole('dialog', { name: 'New pixel art' }).waitFor();
    },
  },
  {
    name: 'spritesheet import dialog',
    open: async (page) => {
      await page.getByRole('button', { name: 'Import', exact: true }).click();
      await page.getByRole('button', { name: 'PNG spritesheet' }).click();
      await page.getByRole('dialog', { name: 'Import PNG spritesheet' }).waitFor();
    },
  },
  {
    name: 'asset credits page',
    open: async (page) => {
      await page.getByRole('button', { name: 'Asset credits' }).click();
      await page.getByRole('button', { name: 'Back to editor' }).waitFor();
    },
  },
  {
    name: 'backup restore review',
    open: async (page) => {
      await chooseBackup(page, RESTORE_BACKUP);
      await page.getByRole('group', { name: 'Restore this backup?' }).waitFor();
    },
  },
  {
    name: 'refused backup',
    open: async (page) => {
      await chooseBackup(page, OTHER_APP_BACKUP);
      await page
        .getByTestId('backup-problem')
        .getByText(/a backup from/)
        .waitFor();
    },
  },
];

for (const { name, open } of VIEWS) {
  test(`${name} has no WCAG 2.2 AA violations`, async ({ page }) => {
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Pixel Art Builder' }).waitFor();
    await open(page);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
    expect(violations.map(describeViolation)).toEqual([]);
  });
}

// The server's 404 page is plain HTML outside the app, so it follows the system's color scheme,
// which the `light` and `dark` projects set, rather than the app's theme setting.
test('404 page has no WCAG 2.2 AA violations', async ({ page }) => {
  await page.goto('./404.html');
  await page.getByRole('heading', { name: 'Page not found' }).waitFor();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_22_AA_TAGS).analyze();
  expect(violations.map(describeViolation)).toEqual([]);
});
