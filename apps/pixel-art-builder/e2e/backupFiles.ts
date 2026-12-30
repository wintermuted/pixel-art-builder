// Backup files that the accessibility and pseudo-locale checks choose, to open the restore
// review and the refusal message in the Library tab.
import type { Page } from '@playwright/test';
import { createPixelDocument, serializePixelDocument } from '../src/domain/document';

const artwork = createPixelDocument({
  id: 'backup-000001',
  name: 'Backup cat',
  width: 2,
  height: 2,
});

/**
 * A backup holding one artwork and the theme. The browser already holds an artwork with its id,
 * so the review lists that artwork as one the restore replaces.
 */
export const RESTORE_BACKUP = JSON.stringify({
  app: 'pixel-art-builder',
  schemaVersion: 1,
  exportedAt: '2026-12-29T10:00:00.000Z',
  data: {
    artworks: [{ revision: 'r1', document: artwork }],
    drafts: [],
    settings: { 'pixel-art:theme': 'system' },
  },
});

/** Another app's backup, which the Pixel Art Builder refuses. */
export const OTHER_APP_BACKUP = JSON.stringify({
  app: 'sub-killer',
  schemaVersion: 1,
  exportedAt: '2026-12-29T10:00:00.000Z',
  data: {},
});

/**
 * Saves an artwork with the backup artwork's id under another name, then chooses a backup file
 * in the Library tab's restore file picker.
 *
 * @param page - The editor page.
 * @param text - The backup file's text.
 */
export async function chooseBackup(page: Page, text: string): Promise<void> {
  const local = `{"revision":"r0","document":${serializePixelDocument({ ...artwork, name: 'Local cat' })}}`;
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key, value),
    [`pixel-art:v1:doc:${artwork.id}`, local],
  );
  await page.getByTestId('backup-input').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
}
