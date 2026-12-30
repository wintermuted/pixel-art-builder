/** The English text of the Library tab's backup and restore section. */
const enBackup = {
  title: 'Back up and restore',
  description:
    'Save every artwork, draft and setting this app keeps in this browser to one file, then restore it in another browser or on another site. The file stays on your device; nothing is uploaded.',
  backUp: 'Back up all data',
  restore: 'Restore from backup',
  chooseFile: 'Backup file to restore',
  downloaded: 'Backup downloaded as <file>{{file}}</file>.',
  skipped_one: '{{count, number}} stored item could not be read and was left out.',
  skipped_other: '{{count, number}} stored items could not be read and were left out.',
  reviewTitle: 'Restore this backup?',
  reviewDate: 'This backup is from {{date}}. It holds:',
  artworks_one: '{{count, number}} saved artwork',
  artworks_other: '{{count, number}} saved artworks',
  drafts_one: '{{count, number}} recoverable draft',
  drafts_other: '{{count, number}} recoverable drafts',
  settings: 'Your view, theme and language settings',
  keeps:
    "Artwork and drafts saved here that the backup doesn't have stay. The backup's settings replace the ones here.",
  replacesArtworks_one: 'Restoring replaces this saved artwork with the version in the backup:',
  replacesArtworks_other:
    'Restoring replaces these {{count, number}} saved artworks with the versions in the backup:',
  replacesDrafts_one: 'Restoring replaces this draft with the one in the backup:',
  replacesDrafts_other:
    'Restoring replaces these {{count, number}} drafts with the ones in the backup:',
  confirm: 'Restore',
  confirmReplace: 'Replace and restore',
  restored: 'Backup restored.',
  canceled: 'Restore canceled. Nothing was changed.',
  failed: 'The backup could not be restored, so nothing was changed. {{detail}}',
  refused: {
    malformed:
      'This file is not a Pixel Art Builder backup, or it is damaged. Nothing was changed.',
    otherApp:
      'This file is a backup from <app>{{app}}</app>, not Pixel Art Builder. Nothing was changed.',
    newer:
      'This backup uses a newer format than this version of Pixel Art Builder can read. Nothing was changed.',
  },
};

export default enBackup;
