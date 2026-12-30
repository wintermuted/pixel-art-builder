import { useEffect, useId, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@wintermuted/ui-react';
import { Download, Upload } from 'lucide-react';
import { useFormatters } from '@pixel-art-builder/i18n';
import { Message, causeMessage, messageText } from '../i18n/message';
import {
  BackupRefusal,
  CheckedBackup,
  MAX_BACKUP_BYTES,
  ReplacedItems,
  backupFileName,
  createBackup,
  parseBackup,
  replacedItems,
  restoreBackup,
  serializeBackup,
} from '../storage/backup';
import { downloadBlob } from '../storage/files';

/** Props for {@link BackupPanel}. */
interface Props {
  /** The browser storage to back up and restore into, such as `localStorage`. */
  storage: Storage;
  /** Called after a backup is restored, so the editor can show its artwork and settings. */
  onRestored: (backup: CheckedBackup) => void;
}

/** What an action did, to say in the status line. */
type Outcome =
  | { kind: 'downloaded'; file: string; skipped: number }
  | { kind: 'restored' | 'canceled' };

/** The last outcome. `id` changes every time, so the same outcome is announced again. */
type Status = Outcome & { id: number };

/** Why the chosen file wasn't restored: it was refused, or writing it failed. */
type Problem = { kind: 'refused'; refusal: BackupRefusal } | { kind: 'failed'; detail: Message };

/** A checked backup waiting for the user to confirm, with what restoring it replaces. */
interface Pending {
  /** The backup. */
  backup: CheckedBackup;
  /** The names of the saved items it replaces. */
  replaced: ReplacedItems;
}

/**
 * Reads and checks a chosen backup file.
 *
 * @throws `BackupRefusal` if the file is too large to be a backup, can't be read, or isn't a
 * backup this release can restore.
 */
async function readBackupFile(file: File): Promise<CheckedBackup> {
  if (file.size > MAX_BACKUP_BYTES) throw new BackupRefusal('malformed');
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new BackupRefusal('malformed');
  }
  return parseBackup(text);
}

/** Shows why a file was refused. A backup's app name is shown as it is written. */
function RefusalText({ refusal }: { refusal: BackupRefusal }): React.JSX.Element {
  const { t } = useTranslation();
  if (refusal.reason === 'otherApp')
    return (
      <Trans
        i18nKey="backup.refused.otherApp"
        values={{ app: refusal.app }}
        components={{ app: <bdi translate="no" /> }}
      />
    );
  return (
    <>{refusal.reason === 'newer' ? t('backup.refused.newer') : t('backup.refused.malformed')}</>
  );
}

/** Shows the names of saved items that restoring replaces, after the sentence that says so. */
function ReplacedList({ intro, names }: { intro: string; names: string[] }): React.JSX.Element {
  return (
    <div>
      <p className="pixel-hint">{intro}</p>
      <ul className="pixel-backup-list" translate="no">
        {names.map((name, index) => (
          <li key={index}>{name}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Lets the user download one file holding every artwork, draft and setting the app keeps in
 * this browser, and restore such a file after seeing what it holds and what it replaces. A file
 * that isn't a backup, is another app's or uses a newer format is refused, and nothing changes.
 * Nothing is sent over the network.
 */
export default function BackupPanel({ storage, onRestored }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { formatDate } = useFormatters();
  const titleId = useId();
  const reviewId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const restoreButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const statusCount = useRef(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    if (pending) cancelButton.current?.focus();
  }, [pending]);

  function announce(outcome: Outcome): void {
    statusCount.current += 1;
    setProblem(null);
    setStatus({ ...outcome, id: statusCount.current });
  }

  function refuse(next: Problem): void {
    setStatus(null);
    setProblem(next);
  }

  function handleBackUp(): void {
    const now = new Date();
    const { backup, skipped } = createBackup(storage, now);
    const file = backupFileName(now);
    downloadBlob(new Blob([serializeBackup(backup)], { type: 'application/json' }), file);
    announce({ kind: 'downloaded', file, skipped });
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    // Cleared so choosing the same file again reads it again.
    event.target.value = '';
    if (!file) return;
    setPending(null);
    try {
      const backup = await readBackupFile(file);
      setStatus(null);
      setProblem(null);
      setPending({ backup, replaced: replacedItems(storage, backup) });
    } catch (cause) {
      refuse(
        cause instanceof BackupRefusal
          ? { kind: 'refused', refusal: cause }
          : { kind: 'failed', detail: causeMessage(cause) },
      );
    }
  }

  function handleConfirm(): void {
    if (!pending) return;
    setPending(null);
    restoreButton.current?.focus();
    try {
      restoreBackup(storage, pending.backup);
    } catch (cause) {
      refuse({ kind: 'failed', detail: causeMessage(cause) });
      return;
    }
    onRestored(pending.backup);
    announce({ kind: 'restored' });
  }

  function handleCancel(): void {
    setPending(null);
    restoreButton.current?.focus();
    announce({ kind: 'canceled' });
  }

  const replacing = pending
    ? pending.replaced.artworks.length + pending.replaced.drafts.length > 0
    : false;

  return (
    <section className="pixel-stack pixel-backup" aria-labelledby={titleId}>
      <h4 id={titleId} className="wm-sidebar-section-title">
        {t('backup.title')}
      </h4>
      <p className="pixel-hint">{t('backup.description')}</p>
      <div className="pixel-actions">
        <Button size="sm" variant="secondary" icon={<Download size={14} />} onClick={handleBackUp}>
          {t('backup.backUp')}
        </Button>
        <Button
          ref={restoreButton}
          size="sm"
          variant="secondary"
          icon={<Upload size={14} />}
          onClick={() => fileInput.current?.click()}
        >
          {t('backup.restore')}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          tabIndex={-1}
          aria-label={t('backup.chooseFile')}
          data-testid="backup-input"
          onChange={(event) => void handleFile(event)}
        />
      </div>
      <div>
        {/* Both stay on the page, so screen readers announce their text when it changes. */}
        <p className="pixel-hint" role="status" data-testid="backup-status">
          {status && (
            <span key={status.id}>
              {status.kind === 'downloaded' ? (
                <>
                  <Trans
                    i18nKey="backup.downloaded"
                    values={{ file: status.file }}
                    components={{ file: <bdi translate="no" /> }}
                  />
                  {status.skipped > 0 && <> {t('backup.skipped', { count: status.skipped })}</>}
                </>
              ) : status.kind === 'restored' ? (
                t('backup.restored')
              ) : (
                t('backup.canceled')
              )}
            </span>
          )}
        </p>
        <div role="alert" data-testid="backup-problem">
          {problem && (
            <p className="wm-alert wm-alert-danger">
              {problem.kind === 'refused' ? (
                <RefusalText refusal={problem.refusal} />
              ) : (
                t('backup.failed', { detail: messageText(t, problem.detail) })
              )}
            </p>
          )}
        </div>
      </div>
      {pending && (
        <div className="pixel-stack pixel-backup-review" role="group" aria-labelledby={reviewId}>
          <h5 id={reviewId} className="wm-sidebar-section-title">
            {t('backup.reviewTitle')}
          </h5>
          <div>
            <p className="pixel-hint">
              {t('backup.reviewDate', {
                date: formatDate(pending.backup.exportedAt, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                }),
              })}
            </p>
            <ul className="pixel-backup-list">
              <li>{t('backup.artworks', { count: pending.backup.artworks.length })}</li>
              <li>{t('backup.drafts', { count: pending.backup.drafts.length })}</li>
              {Object.keys(pending.backup.settings).length > 0 && <li>{t('backup.settings')}</li>}
            </ul>
          </div>
          <p className="pixel-hint">{t('backup.keeps')}</p>
          {pending.replaced.artworks.length > 0 && (
            <ReplacedList
              intro={t('backup.replacesArtworks', { count: pending.replaced.artworks.length })}
              names={pending.replaced.artworks}
            />
          )}
          {pending.replaced.drafts.length > 0 && (
            <ReplacedList
              intro={t('backup.replacesDrafts', { count: pending.replaced.drafts.length })}
              names={pending.replaced.drafts}
            />
          )}
          <div className="pixel-actions">
            <Button size="sm" variant={replacing ? 'danger' : 'primary'} onClick={handleConfirm}>
              {replacing ? t('backup.confirmReplace') : t('backup.confirm')}
            </Button>
            <Button ref={cancelButton} size="sm" variant="secondary" onClick={handleCancel}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
