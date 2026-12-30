import { useId, useRef, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@wintermuted/ui-react';
import { Download } from 'lucide-react';
import { useFormatters } from '@pixel-art-builder/i18n';
import type { MovedSettings } from '../build/site';
import { downloadBackup } from '../storage/backup';

/** Props for {@link MovedNotice}. */
interface Props {
  /** Where the app has moved, and the day this address stops serving it. */
  moved: MovedSettings;
  /**
   * The browser storage to back up, such as `localStorage`. Without it, when the browser blocks
   * storage, there's nothing saved here to back up, so the notice has no backup button.
   */
  storage?: Storage;
}

/** The last backup downloaded. `id` changes every time, so the same file is announced again. */
interface Downloaded {
  /** Counts the downloads. */
  id: number;
  /** The file's name. */
  file: string;
  /** How many stored items couldn't be read and were left out. */
  skipped: number;
}

/** Links to the new address, which is an address and not text, so it isn't translated. */
function AddressLink({
  href,
  children,
}: {
  /** The new address. */
  href: string;
  /** The address as people read it, which `<Trans>` passes in. */
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <a href={href}>
      <bdi translate="no">{children}</bdi>
    </a>
  );
}

/**
 * Tells people the app has moved, links to the new address, and lets them back up their artwork
 * here to restore it there. Only the old address's last release shows it. It never redirects:
 * people follow the link when they choose.
 */
export default function MovedNotice({ moved, storage }: Props): React.JSX.Element {
  const { t } = useTranslation();
  const { formatDate } = useFormatters();
  const headingId = useId();
  const downloads = useRef(0);
  const [downloaded, setDownloaded] = useState<Downloaded | null>(null);
  const url = new URL(moved.to);
  const address = url.host + url.pathname.replace(/\/$/, '');
  // A day, not a moment, so it's formatted in UTC and reads the same in every time zone.
  const stopDate = formatDate(new Date(`${moved.stopDate}T00:00:00Z`), {
    dateStyle: 'long',
    timeZone: 'UTC',
  });

  function handleBackUp(): void {
    if (!storage) return;
    downloads.current += 1;
    setDownloaded({ id: downloads.current, ...downloadBackup(storage) });
  }

  return (
    <aside className="pixel-moved-notice wm-alert wm-alert-info" aria-labelledby={headingId}>
      <p>
        <strong id={headingId}>
          <Trans
            i18nKey="moved.heading"
            values={{ address }}
            components={{ site: <AddressLink href={moved.to} /> }}
          />
        </strong>
      </p>
      <p>
        <Trans i18nKey="moved.body" values={{ date: stopDate }} components={{ date: <bdi /> }} />
      </p>
      {storage && (
        <>
          <div className="pixel-actions">
            <Button
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              onClick={handleBackUp}
            >
              {t('moved.backUp')}
            </Button>
          </div>
          {/* It stays on the page, so screen readers announce its text when it changes. */}
          <p role="status" data-testid="moved-status">
            {downloaded && (
              <span key={downloaded.id}>
                <Trans
                  i18nKey="backup.downloaded"
                  values={{ file: downloaded.file }}
                  components={{ file: <bdi translate="no" /> }}
                />
                {downloaded.skipped > 0 && (
                  <> {t('backup.skipped', { count: downloaded.skipped })}</>
                )}
              </span>
            )}
          </p>
        </>
      )}
    </aside>
  );
}
