// @vitest-environment node
import { LANGUAGE_STORAGE_KEY } from '@pixel-art-builder/i18n';
import { createPixelDocument } from '../domain';
import { VIEW_STORAGE_KEY } from '../editor/view';
import { PixelArtError } from '../i18n/PixelArtError';
import { MemoryStorage } from '../test/memoryStorage';
import {
  BackupRefusal,
  backupFileName,
  createBackup,
  parseBackup,
  replacedItems,
  restoreBackup,
  serializeBackup,
} from './backup';
import { LocalPixelLibrary } from './localLibrary';
import { CANVAS_THEME_STORAGE_KEY, THEME_STORAGE_KEY } from './settingsKeys';

const cat = createPixelDocument({ id: 'cat-00000001', name: 'Cat', width: 2, height: 2 });
const dog = createPixelDocument({ id: 'dog-00000001', name: 'Dog', width: 3, height: 1 });
const VIEW = { background: 'color', backgroundColor: '#223344', gridLines: false };

/** Returns storage holding two saved artworks, a draft of one, and every setting. */
function filledStorage(): MemoryStorage {
  const storage = new MemoryStorage();
  const library = new LocalPixelLibrary(storage);
  const saved = library.save(cat, null);
  if (!saved.ok) throw new Error(saved.error);
  library.save(dog, null);
  library.saveDraft({ ...cat, name: 'Cat edited' }, saved.value.revision);
  storage.setItem(VIEW_STORAGE_KEY, JSON.stringify(VIEW));
  storage.setItem(THEME_STORAGE_KEY, 'dark');
  storage.setItem(CANVAS_THEME_STORAGE_KEY, 'light');
  storage.setItem(LANGUAGE_STORAGE_KEY, 'es');
  storage.setItem('another-app:data', 'not ours');
  return storage;
}

/** Returns the backup file's text for storage. */
function backupText(storage: Storage): string {
  return serializeBackup(createBackup(storage, new Date('2026-12-29T10:00:00Z')).backup);
}

/** Returns a backup file's text with its envelope or data changed. */
function edited(change: (file: Record<string, any>) => void): string {
  const file = JSON.parse(backupText(filledStorage()));
  change(file);
  return JSON.stringify(file);
}

/** Parses and restores a file, as the editor does. */
function restoreFile(storage: Storage, text: string): void {
  restoreBackup(storage, parseBackup(text));
}

describe('backups', () => {
  test('a round trip brings back every artwork, draft and setting', () => {
    const original = filledStorage();
    const text = backupText(original);
    const restored = new MemoryStorage();
    restored.setItem('another-app:data', 'not ours');

    restoreFile(restored, text);

    expect(restored.items).toStrictEqual(original.items);
  });

  test('restored artwork keeps its id and revision, so it saves without a conflict', () => {
    const original = filledStorage();
    const restored = new MemoryStorage();
    restoreFile(restored, backupText(original));

    const library = new LocalPixelLibrary(restored);
    const loaded = library.load(cat.id);
    if (!loaded.ok) throw new Error(loaded.error);
    expect(new LocalPixelLibrary(original).load(cat.id)).toStrictEqual(loaded);
    expect(library.save({ ...cat, name: 'Cat 2' }, loaded.value.revision).ok).toBe(true);
    const draft = library.loadDraft(cat.id);
    expect(draft.ok && draft.value.revision).toBe(loaded.value.revision);
  });

  test('writes the shared format with every key', () => {
    const { backup, skipped } = createBackup(filledStorage(), new Date('2026-12-29T10:00:00Z'));

    expect(skipped).toBe(0);
    expect(backup).toMatchObject({
      app: 'pixel-art-builder',
      schemaVersion: 1,
      exportedAt: '2026-12-29T10:00:00.000Z',
    });
    expect(backup.data.artworks.map((entry) => entry.document.id)).toEqual([cat.id, dog.id]);
    expect(backup.data.drafts.map((entry) => entry.document.name)).toEqual(['Cat edited']);
    expect(backup.data.settings).toStrictEqual({
      [VIEW_STORAGE_KEY]: VIEW,
      [THEME_STORAGE_KEY]: 'dark',
      [CANVAS_THEME_STORAGE_KEY]: 'light',
      [LANGUAGE_STORAGE_KEY]: 'es',
    });
    expect(JSON.stringify(backup)).not.toContain('not ours');
  });

  test('names the file after the local date', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 30))).toBe(
      'pixel-art-builder-backup-2026-01-05.json',
    );
  });

  test('leaves out and counts stored items it cannot read', () => {
    const storage = filledStorage();
    storage.setItem('pixel-art:v1:doc:broken-0001', '{not json');
    storage.setItem('pixel-art:v1:draft:broken-0002', '{}');

    const { backup, skipped } = createBackup(storage);

    expect(skipped).toBe(2);
    expect(backup.data.artworks).toHaveLength(2);
    expect(() => parseBackup(serializeBackup(backup))).not.toThrow();
  });

  test('keeps artwork the backup does not have, and lists what it replaces', () => {
    const storage = new MemoryStorage();
    const library = new LocalPixelLibrary(storage);
    const own = createPixelDocument({ id: 'own-00000001', name: 'Mine' });
    library.save(own, null);
    library.save({ ...cat, name: 'Cat here' }, null);
    const backup = parseBackup(backupText(filledStorage()));

    expect(replacedItems(storage, backup)).toStrictEqual({ artworks: ['Cat here'], drafts: [] });
    restoreBackup(storage, backup);

    expect(library.list()).toMatchObject({
      value: { entries: [{ name: 'Cat' }, { name: 'Dog' }, { name: 'Mine' }] },
    });
    expect(replacedItems(storage, backup)).toStrictEqual({ artworks: [], drafts: [] });
  });

  test('puts everything back when storage fills up part way', () => {
    const storage = new QuotaStorage(0);
    const library = new LocalPixelLibrary(storage);
    library.save({ ...cat, name: 'Cat here' }, null);
    storage.setItem(THEME_STORAGE_KEY, 'light');
    const before = new Map(storage.items);
    const full = new QuotaStorage(0);
    for (const [key, value] of before) full.setItem(key, value);
    restoreFile(full, backupText(filledStorage()));
    storage.limit = (storage.size() + full.size()) / 2;

    expect(() => restoreFile(storage, backupText(filledStorage()))).toThrow(PixelArtError);
    expect(storage.items).toStrictEqual(before);
  });

  test('puts everything back when one replaced artwork grew into the room another freed', () => {
    const large = { width: 32, height: 32 };
    const small = { width: 2, height: 2 };
    const storage = new QuotaStorage(0);
    const library = new LocalPixelLibrary(storage);
    library.save(createPixelDocument({ id: cat.id, name: 'Cat', ...large }), null);
    library.save(createPixelDocument({ id: dog.id, name: 'Dog', ...small }), null);
    const before = new Map(storage.items);
    const source = new MemoryStorage();
    const other = new LocalPixelLibrary(source);
    other.save(createPixelDocument({ id: cat.id, name: 'Cat', ...small }), null);
    other.save(createPixelDocument({ id: dog.id, name: 'Dog', ...large }), null);
    other.save(createPixelDocument({ id: 'fox-00000001', name: 'Fox', ...large }), null);
    storage.limit = storage.size() + 100;

    expect(() => restoreFile(storage, backupText(source))).toThrow(PixelArtError);
    expect(storage.items).toStrictEqual(before);
  });
});

describe('refused backups', () => {
  test.each([
    ['text that is not JSON', '{"app":'],
    ['JSON that is not a backup', '[1, 2]'],
    ['a backup without an app', edited((file) => delete file.app)],
    ['a fractional schema', edited((file) => (file.schemaVersion = 1.5))],
    ['a missing date', edited((file) => delete file.exportedAt)],
    ['a date that is not ISO 8601', edited((file) => (file.exportedAt = 'yesterday'))],
    ['missing drafts', edited((file) => delete file.data.drafts)],
    ['a damaged artwork', edited((file) => (file.data.artworks[0].document.width = 0))],
    ['an artwork with an unknown field', edited((file) => (file.data.artworks[0].extra = 1))],
    ['two artworks with one id', edited((file) => file.data.artworks.push(file.data.artworks[0]))],
    [
      'a saved artwork without a revision',
      edited((file) => (file.data.artworks[0].revision = null)),
    ],
    ['an unknown theme', edited((file) => (file.data.settings[THEME_STORAGE_KEY] = 'pink'))],
    [
      'damaged view settings',
      edited((file) => (file.data.settings[VIEW_STORAGE_KEY] = { gridLines: 1 })),
    ],
    ['an app name that is not a name', edited((file) => (file.app = '<b>x</b>'))],
  ])('%s is refused as damaged, and nothing changes', (_case, text) => {
    const storage = filledStorage();
    const before = new Map(storage.items);

    expect(() => restoreFile(storage, text)).toThrow(
      expect.objectContaining({ reason: 'malformed' }),
    );
    expect(storage.items).toStrictEqual(before);
  });

  test("another app's backup is refused with its name, and nothing changes", () => {
    const storage = filledStorage();
    const before = new Map(storage.items);
    const text = edited((file) => (file.app = 'sub-killer'));

    expect(() => restoreFile(storage, text)).toThrow(
      expect.objectContaining({ reason: 'otherApp', app: 'sub-killer' }),
    );
    expect(storage.items).toStrictEqual(before);
  });

  test('a newer schema is refused, and nothing changes', () => {
    const storage = filledStorage();
    const before = new Map(storage.items);
    const text = edited((file) => (file.schemaVersion = 2));

    expect(() => restoreFile(storage, text)).toThrow(BackupRefusal);
    expect(() => restoreFile(storage, text)).toThrow(expect.objectContaining({ reason: 'newer' }));
    expect(storage.items).toStrictEqual(before);
  });

  test('unknown settings are left out', () => {
    const backup = parseBackup(edited((file) => (file.data.settings['future.setting'] = 1)));

    expect(Object.keys(backup.settings)).not.toContain('future.setting');
  });
});

/** A storage area that refuses writes past a total size, like a full browser store. */
class QuotaStorage extends MemoryStorage {
  /** The most characters of keys and values it holds. */
  limit: number;

  constructor(limit: number) {
    super();
    this.limit = limit || Number.POSITIVE_INFINITY;
  }

  /** Returns the characters of keys and values held now. */
  size(): number {
    return [...this.items].reduce((total, [key, value]) => total + key.length + value.length, 0);
  }

  setItem(key: string, value: string): void {
    const after = this.size() - (this.items.get(key)?.length ?? -key.length) + value.length;
    if (after > this.limit) throw new DOMException('full', 'QuotaExceededError');
    super.setItem(key, value);
  }
}
