import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@wintermuted/ui-react';
import { LANGUAGE_STORAGE_KEY } from '@pixel-art-builder/i18n';
import { PixelDocument, createPixelDocument } from '../domain';
import i18n from '../i18n/config';
import { createBackup, serializeBackup } from '../storage/backup';
import { LocalPixelLibrary } from '../storage/localLibrary';
import { THEME_STORAGE_KEY } from '../storage/settingsKeys';
import { BrowserArtworkStore } from '../storage/store';
import { MemoryStorage } from '../test/memoryStorage';
import PixelArtApp from './PixelArtApp';
import { VIEW_STORAGE_KEY } from './view';

const cat = createPixelDocument({ id: 'cat-00000001', name: 'Cat', width: 2, height: 2 });
const blank = createPixelDocument({ id: 'blank-000001', name: 'Blank' });
const VIEW = { background: 'color', backgroundColor: '#223344', gridLines: false };

/** Saves Cat, a draft of it and every setting into storage, and returns Cat's revision. */
function fill(storage: Storage, name = 'Cat'): string | null {
  const library = new LocalPixelLibrary(storage);
  const saved = library.save({ ...cat, name }, null);
  if (!saved.ok) throw new Error(saved.error);
  library.saveDraft({ ...cat, name: `${name} edited` }, saved.value.revision);
  storage.setItem(VIEW_STORAGE_KEY, JSON.stringify(VIEW));
  storage.setItem(THEME_STORAGE_KEY, 'dark');
  return saved.value.revision;
}

/** Returns the text of a backup of Cat, its draft and every setting, with `change` applied. */
function backupText(change: (file: Record<string, any>) => void = () => {}): string {
  const storage = new MemoryStorage();
  fill(storage);
  const file = JSON.parse(serializeBackup(createBackup(storage).backup));
  change(file);
  return JSON.stringify(file);
}

/**
 * Renders the editor on this browser's `localStorage`, as the page does. Without a document, it
 * opens a saved blank artwork, so the editor has no unsaved edits to back up as a draft.
 */
function renderApp(document?: PixelDocument, revision: string | null = null): void {
  let initialDocument = document;
  let initialRevision = revision;
  if (!initialDocument) {
    const saved = new LocalPixelLibrary(localStorage).save(blank, null);
    if (!saved.ok) throw new Error(saved.error);
    initialDocument = blank;
    initialRevision = saved.value.revision;
  }
  render(
    <ThemeProvider storageKey={THEME_STORAGE_KEY}>
      <PixelArtApp
        store={new BrowserArtworkStore(new LocalPixelLibrary(localStorage))}
        initialDocument={initialDocument}
        initialRevision={initialRevision}
        confirm={() => true}
        backupStorage={localStorage}
      />
    </ThemeProvider>,
  );
}

/** Chooses a file in the restore file picker. */
function choose(text: string): void {
  const input = screen.getByTestId('backup-input');
  const file = new File([text], 'backup.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  fireEvent.change(input);
}

/** Returns every `localStorage` item. */
function stored(): Record<string, string | null> {
  return Object.fromEntries(
    Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]),
  );
}

afterEach(async () => {
  await act(() => i18n.changeLanguage('en'));
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('backup and restore', () => {
  test('downloads every artwork, draft and setting as one file, without the network', async () => {
    fill(localStorage);
    renderApp();
    const fetch = vi.spyOn(globalThis, 'fetch');
    let blob: Blob | undefined;
    const downloads: string[] = [];
    URL.createObjectURL = vi.fn((value: Blob | MediaSource) => {
      blob = value as Blob;
      return 'blob:backup';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });

    await userEvent.click(screen.getByRole('button', { name: 'Back up all data' }));

    expect(downloads).toHaveLength(1);
    expect(downloads[0]).toMatch(/^pixel-art-builder-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const file = JSON.parse(await (blob as Blob).text());
    expect(file).toMatchObject({ app: 'pixel-art-builder', schemaVersion: 1 });
    expect(file.data.artworks.map((entry: any) => entry.document.name)).toStrictEqual([
      'Blank',
      'Cat',
    ]);
    expect(file.data.drafts.map((entry: any) => entry.document.name)).toStrictEqual(['Cat edited']);
    expect(file.data.settings).toStrictEqual({
      [VIEW_STORAGE_KEY]: VIEW,
      [THEME_STORAGE_KEY]: 'dark',
    });
    const status = screen.getByTestId('backup-status');
    expect(status).toHaveTextContent(`Backup downloaded as ${downloads[0]}.`);
    expect(within(status).getByText(downloads[0])).toHaveAttribute('translate', 'no');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('restores a backup after showing what it holds, keeping ids, and applies its settings', async () => {
    renderApp();
    const fetch = vi.spyOn(globalThis, 'fetch');

    choose(backupText());
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    expect(review).toHaveTextContent('This backup is from');
    expect(review).toHaveTextContent('1 saved artwork');
    expect(review).toHaveTextContent('1 recoverable draft');
    expect(review).toHaveTextContent('Your view, theme and language settings');
    expect(within(review).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(localStorage.getItem(`pixel-art:v1:doc:${cat.id}`)).toBeNull();

    await userEvent.click(within(review).getByRole('button', { name: 'Restore' }));

    expect(screen.getByTestId('backup-status')).toHaveTextContent('Backup restored.');
    expect(screen.queryByRole('group', { name: 'Restore this backup?' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Open Cat' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Recover draft Cat edited' })).toBeVisible();
    expect(new LocalPixelLibrary(localStorage).load(cat.id)).toMatchObject({
      ok: true,
      value: { document: { id: cat.id, name: 'Cat' } },
    });
    expect(screen.getByTestId('background-color')).toHaveTextContent('#223344');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('Cancel leaves everything as it was', async () => {
    fill(localStorage, 'Cat here');
    renderApp();
    const before = stored();

    choose(backupText());
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    await userEvent.click(within(review).getByRole('button', { name: 'Cancel' }));

    expect(screen.getByTestId('backup-status')).toHaveTextContent(
      'Restore canceled. Nothing was changed.',
    );
    expect(screen.getByRole('button', { name: 'Restore from backup' })).toHaveFocus();
    expect(stored()).toStrictEqual(before);
  });

  test('names the artwork and draft a backup replaces, and reloads the open artwork', async () => {
    const revision = fill(localStorage, 'Cat here');
    renderApp({ ...cat, name: 'Cat here' }, revision);

    choose(backupText());
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    expect(review).toHaveTextContent(
      'Restoring replaces this saved artwork with the version in the backup:',
    );
    expect(within(review).getByText('Cat here').closest('[translate="no"]')).not.toBeNull();
    expect(within(review).getByText('Cat here edited')).toBeVisible();

    await userEvent.click(within(review).getByRole('button', { name: 'Replace and restore' }));

    expect(await screen.findByRole('button', { name: 'Open Cat' })).toBeVisible();
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Cat'));
  });

  test('keeps unsaved edits to the open artwork a backup replaces, and offers to save a copy', async () => {
    const revision = fill(localStorage, 'Cat here');
    renderApp({ ...cat, name: 'Cat here' }, revision);
    const name = screen.getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Cat mine');

    choose(backupText());
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    await userEvent.click(within(review).getByRole('button', { name: 'Replace and restore' }));

    expect(await screen.findByTestId('storage-error')).toHaveTextContent(
      'This artwork was changed elsewhere while you have unsaved edits.',
    );
    expect(screen.getByRole('button', { name: 'Save as copy' })).toBeVisible();
    expect(name).toHaveValue('Cat mine');
  });

  test('restores the language a backup holds', async () => {
    renderApp();

    choose(backupText((file) => (file.data.settings[LANGUAGE_STORAGE_KEY] = 'es')));
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    await userEvent.click(within(review).getByRole('button', { name: 'Restore' }));

    await waitFor(() =>
      expect(screen.getByTestId('backup-status')).toHaveTextContent(
        'Copia de seguridad restaurada.',
      ),
    );
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('es');
  });

  test.each([
    [
      'a damaged file',
      backupText((file) => (file.data.artworks[0].document.width = 0)),
      'This file is not a Pixel Art Builder backup, or it is damaged. Nothing was changed.',
    ],
    [
      "another app's backup",
      backupText((file) => (file.app = 'sub-killer')),
      'This file is a backup from sub-killer, not Pixel Art Builder. Nothing was changed.',
    ],
    [
      'a newer backup',
      backupText((file) => (file.schemaVersion = 2)),
      'This backup uses a newer format than this version of Pixel Art Builder can read. Nothing was changed.',
    ],
  ])('refuses %s and changes nothing', async (_case, text, message) => {
    fill(localStorage, 'Cat here');
    renderApp();
    const before = stored();

    choose(text);

    await waitFor(() => expect(screen.getByTestId('backup-problem')).toHaveTextContent(message));
    expect(screen.queryByRole('group', { name: 'Restore this backup?' })).toBeNull();
    expect(stored()).toStrictEqual(before);
  });

  test("shows another app's name as it is written", async () => {
    renderApp();

    choose(backupText((file) => (file.app = 'sub-killer')));

    const name = await within(screen.getByTestId('backup-problem')).findByText('sub-killer');
    expect(name).toHaveAttribute('translate', 'no');
  });

  test('says nothing changed when storage fills up during a restore', async () => {
    renderApp();
    choose(backupText());
    const review = await screen.findByRole('group', { name: 'Restore this backup?' });
    const before = stored();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });

    await userEvent.click(within(review).getByRole('button', { name: 'Restore' }));

    expect(screen.getByTestId('backup-problem')).toHaveTextContent(
      'The backup could not be restored, so nothing was changed. Browser storage is full.',
    );
    expect(stored()).toStrictEqual(before);
  });
});
