import { LANGUAGE_STORAGE_KEY } from '@pixel-art-builder/i18n';
import { isRecord } from '../domain/documentChecks';
import { VIEW_STORAGE_KEY, parseViewSettings } from '../editor/view';
import { PixelArtError } from '../i18n/PixelArtError';
import { downloadBlob } from './files';
import {
  DOCUMENT_PREFIX,
  DRAFT_PREFIX,
  RevisionedDocument,
  decodeStoredDocument,
  encodeStoredDocument,
} from './localLibrary';
import { CANVAS_THEME_STORAGE_KEY, THEME_STORAGE_KEY } from './settingsKeys';

/** The `app` every Pixel Art Builder backup names. */
export const BACKUP_APP = 'pixel-art-builder';
/** The backup format this release writes, and the newest it can restore. */
export const BACKUP_SCHEMA_VERSION = 1;
/** The largest file restore reads, in bytes. Browser storage holds far less than this. */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;

const SETTING_KEYS = [
  VIEW_STORAGE_KEY,
  THEME_STORAGE_KEY,
  CANVAS_THEME_STORAGE_KEY,
  LANGUAGE_STORAGE_KEY,
] as const;
const THEMES: readonly unknown[] = ['system', 'light', 'dark'];
const LANGUAGE_PATTERN = /^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8}){0,4}$/;
const APP_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/** A backup file, in the format every wintermuted app shares. */
export interface Backup {
  /** The app the backup is from, always {@link BACKUP_APP}. */
  app: string;
  /** The format version, {@link BACKUP_SCHEMA_VERSION}. */
  schemaVersion: number;
  /** When the backup was made, as an ISO 8601 date and time in UTC. */
  exportedAt: string;
  /** Everything the app keeps in this browser. */
  data: BackupData;
}

/** What a backup holds. */
export interface BackupData {
  /** Every saved artwork, with its id and revision. */
  artworks: RevisionedDocument[];
  /** Every recoverable draft, with the saved revision its edits started from. */
  drafts: RevisionedDocument[];
  /**
   * The settings that were chosen, by `localStorage` key: the view settings as an object, and the
   * editor's theme, the canvas panel's theme and the language as text.
   */
  settings: Record<string, unknown>;
}

/** A backup that {@link parseBackup} has checked, ready to restore. */
export interface CheckedBackup {
  /** When the backup was made. */
  exportedAt: Date;
  /** The saved artwork. */
  artworks: RevisionedDocument[];
  /** The recoverable drafts. */
  drafts: RevisionedDocument[];
  /** The text each setting is stored as, by `localStorage` key. */
  settings: Record<string, string>;
}

/** The names of items saved here that restoring a backup would replace. */
export interface ReplacedItems {
  /** Saved artwork with the same id as one in the backup, but different content. */
  artworks: string[];
  /** Drafts with the same id as one in the backup, but different content. */
  drafts: string[];
}

/**
 * Why a file can't be restored: it isn't a backup or it's damaged (`malformed`), it's another
 * app's backup (`otherApp`), or it uses a newer format than this release reads (`newer`).
 */
export type BackupRefusalReason = 'malformed' | 'otherApp' | 'newer';

/** An error that says why a file can't be restored. Nothing has been changed. */
export class BackupRefusal extends Error {
  /** Why the file was refused. */
  readonly reason: BackupRefusalReason;
  /** For `otherApp`, the app the backup is from. */
  readonly app?: string;

  /**
   * Creates a refusal.
   *
   * @param reason - Why the file was refused.
   * @param app - For `otherApp`, the app the backup is from.
   */
  constructor(reason: BackupRefusalReason, app?: string) {
    super(app === undefined ? `Not a backup to restore: ${reason}` : `A backup from ${app}`);
    this.name = 'BackupRefusal';
    this.reason = reason;
    this.app = app;
  }
}

/** Returns whether a value is a valid stored value for a setting. */
function isSetting(key: string, value: unknown): boolean {
  if (key === VIEW_STORAGE_KEY) {
    if (!isRecord(value) || Object.keys(value).length !== 3) return false;
    const view = parseViewSettings(JSON.stringify(value));
    return (
      view.background === value.background &&
      view.backgroundColor === value.backgroundColor &&
      view.gridLines === value.gridLines
    );
  }
  if (key === LANGUAGE_STORAGE_KEY)
    return typeof value === 'string' && LANGUAGE_PATTERN.test(value);
  return THEMES.includes(value);
}

/** Returns every key in a storage area. */
function storageKeys(storage: Storage): string[] {
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key !== null) keys.push(key);
  }
  return keys;
}

/** Sorts entries by artwork id, so a backup of the same data is always the same file. */
function byId(a: RevisionedDocument, b: RevisionedDocument): number {
  return a.document.id < b.document.id ? -1 : a.document.id > b.document.id ? 1 : 0;
}

/**
 * Reads every saved artwork, draft and setting in browser storage into a backup. Stored items
 * that can't be read are left out and counted, so every backup it makes can be restored.
 *
 * @param storage - The browser storage, such as `localStorage`.
 * @param now - When the backup is made. Defaults to now.
 * @returns The backup, and how many stored items were left out.
 */
export function createBackup(
  storage: Storage,
  now: Date = new Date(),
): { backup: Backup; skipped: number } {
  const artworks: RevisionedDocument[] = [];
  const drafts: RevisionedDocument[] = [];
  let skipped = 0;
  for (const key of storageKeys(storage)) {
    const draft = key.startsWith(DRAFT_PREFIX);
    if (!draft && !key.startsWith(DOCUMENT_PREFIX)) continue;
    const id = key.slice((draft ? DRAFT_PREFIX : DOCUMENT_PREFIX).length);
    try {
      const entry = decodeStoredDocument(storage.getItem(key), id);
      if (draft) drafts.push(entry);
      else if (entry.revision === null) skipped += 1;
      else artworks.push(entry);
    } catch {
      skipped += 1;
    }
  }
  const settings: Record<string, unknown> = {};
  for (const key of SETTING_KEYS) {
    const text = storage.getItem(key);
    if (text === null) continue;
    const value = key === VIEW_STORAGE_KEY ? parseViewSettings(text) : text;
    if (isSetting(key, value)) settings[key] = value;
  }
  return {
    backup: {
      app: BACKUP_APP,
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: now.toISOString(),
      data: { artworks: artworks.sort(byId), drafts: drafts.sort(byId), settings },
    },
    skipped,
  };
}

/**
 * Returns the file name for a backup made at a time, dated on the reader's calendar, such as
 * `pixel-art-builder-backup-2026-12-29.json`.
 */
export function backupFileName(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `${BACKUP_APP}-backup-${date}.json`;
}

/** Returns a backup as the text of its file. */
export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup);
}

/**
 * Downloads one file holding every artwork, draft and setting the app keeps in `storage`, as the
 * Library tab's "Back up all data" and the moved notice do. Nothing is sent over the network.
 *
 * @param storage - The browser storage, such as `localStorage`.
 * @param now - When the backup is made. Defaults to now.
 * @returns The file's name, and how many stored items couldn't be read and were left out.
 */
export function downloadBackup(
  storage: Storage,
  now: Date = new Date(),
): { file: string; skipped: number } {
  const { backup, skipped } = createBackup(storage, now);
  const file = backupFileName(now);
  downloadBlob(new Blob([serializeBackup(backup)], { type: 'application/json' }), file);
  return { file, skipped };
}

/**
 * Checks the entries of one list in a backup.
 *
 * @throws `BackupRefusal` if an entry isn't valid stored artwork, two have the same id, or a
 * saved artwork has no revision.
 */
function checkEntries(entries: unknown[], saved: boolean): RevisionedDocument[] {
  const ids = new Set<string>();
  return entries.map((entry) => {
    const id = isRecord(entry) && isRecord(entry.document) ? entry.document.id : undefined;
    if (typeof id !== 'string' || ids.has(id)) throw new BackupRefusal('malformed');
    ids.add(id);
    let checked: RevisionedDocument;
    try {
      checked = decodeStoredDocument(JSON.stringify(entry), id);
    } catch {
      throw new BackupRefusal('malformed');
    }
    if (saved && checked.revision === null) throw new BackupRefusal('malformed');
    return checked;
  });
}

/**
 * Reads a backup file's text and checks all of it, without changing anything.
 *
 * It checks `app`, then `schemaVersion`, then `exportedAt`, then every artwork, draft and
 * setting. Settings this release doesn't know are left out.
 *
 * @param text - The file's text.
 * @returns The backup, ready for {@link restoreBackup}.
 * @throws `BackupRefusal` if the file isn't a Pixel Art Builder backup this release can read.
 */
export function parseBackup(text: string): CheckedBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupRefusal('malformed');
  }
  if (!isRecord(parsed) || typeof parsed.app !== 'string') throw new BackupRefusal('malformed');
  if (parsed.app !== BACKUP_APP) {
    if (!APP_PATTERN.test(parsed.app)) throw new BackupRefusal('malformed');
    throw new BackupRefusal('otherApp', parsed.app);
  }
  const { schemaVersion, exportedAt, data } = parsed;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1)
    throw new BackupRefusal('malformed');
  if (schemaVersion > BACKUP_SCHEMA_VERSION) throw new BackupRefusal('newer');
  if (
    typeof exportedAt !== 'string' ||
    !DATE_PATTERN.test(exportedAt) ||
    Number.isNaN(Date.parse(exportedAt))
  )
    throw new BackupRefusal('malformed');
  if (
    !isRecord(data) ||
    !Array.isArray(data.artworks) ||
    !Array.isArray(data.drafts) ||
    !isRecord(data.settings)
  )
    throw new BackupRefusal('malformed');
  const settings: Record<string, string> = {};
  for (const key of SETTING_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(data.settings, key)) continue;
    const value = data.settings[key];
    if (!isSetting(key, value)) throw new BackupRefusal('malformed');
    settings[key] = typeof value === 'string' ? value : JSON.stringify(value);
  }
  return {
    exportedAt: new Date(exportedAt),
    artworks: checkEntries(data.artworks, true),
    drafts: checkEntries(data.drafts, false),
    settings,
  };
}

/** Returns the storage key and text restoring each entry writes. */
function entryWrites(prefix: string, entries: RevisionedDocument[]): [string, string][] {
  return entries.map((entry) => [`${prefix}${entry.document.id}`, encodeStoredDocument(entry)]);
}

/**
 * Returns the names of the items saved here that restoring a backup would replace: those with
 * an artwork's or draft's id from the backup, but different content.
 *
 * @param storage - The browser storage the backup would be restored into.
 * @param backup - The checked backup.
 */
export function replacedItems(storage: Storage, backup: CheckedBackup): ReplacedItems {
  const names = (prefix: string, entries: RevisionedDocument[]) =>
    entryWrites(prefix, entries).flatMap(([key, text], index) => {
      const stored = storage.getItem(key);
      if (stored === null || stored === text) return [];
      const { id, name } = entries[index].document;
      try {
        return [decodeStoredDocument(stored, id).document.name];
      } catch {
        return [name];
      }
    });
  return {
    artworks: names(DOCUMENT_PREFIX, backup.artworks),
    drafts: names(DRAFT_PREFIX, backup.drafts),
  };
}

/**
 * Restores a checked backup into browser storage. Each artwork and draft keeps its id and
 * revision, replacing any saved here with the same id. Artwork and drafts the backup doesn't
 * have stay. The backup's settings replace the ones here.
 *
 * If a write fails, every item already written is put back as it was, so nothing changes.
 *
 * @param storage - The browser storage, such as `localStorage`.
 * @param backup - The backup from {@link parseBackup}.
 * @throws `PixelArtError` `storageFull` if storage is full, or the browser's error if storage
 * refuses a write for another reason.
 */
export function restoreBackup(storage: Storage, backup: CheckedBackup): void {
  const writes: [string, string][] = [
    ...entryWrites(DOCUMENT_PREFIX, backup.artworks),
    ...entryWrites(DRAFT_PREFIX, backup.drafts),
    ...Object.entries(backup.settings),
  ];
  const written: [string, string | null][] = [];
  try {
    for (const [key, text] of writes) {
      const previous = storage.getItem(key);
      storage.setItem(key, text);
      written.push([key, previous]);
    }
  } catch (error) {
    // Remove every written item first. The originals all fit before, so with that room freed
    // they fit again, whichever of them grew or shrank.
    for (const [key] of written) storage.removeItem(key);
    for (const [key, previous] of written) {
      if (previous === null) continue;
      try {
        storage.setItem(key, previous);
      } catch {
        // Keep putting the others back.
      }
    }
    if (error instanceof DOMException && /quota/i.test(error.name))
      throw new PixelArtError('storageFull');
    throw error;
  }
}
