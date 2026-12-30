import type { Translation } from '@pixel-art-builder/i18n';
import type enBackup from './enBackup';

/** The Spanish translations for the Library tab's backup and restore section. */
const esBackup: Translation<typeof enBackup> = {
  title: 'Copia de seguridad y restauración',
  description:
    'Guarda en un archivo todas las obras, borradores y ajustes que esta aplicación conserva en este navegador, y restáuralo en otro navegador o en otro sitio. El archivo se queda en tu dispositivo; no se sube nada.',
  backUp: 'Copiar todos los datos',
  restore: 'Restaurar una copia',
  chooseFile: 'Archivo de copia de seguridad para restaurar',
  downloaded: 'Copia de seguridad descargada como <file>{{file}}</file>.',
  skipped_one: 'No se pudo leer {{count, number}} elemento guardado y se dejó fuera.',
  skipped_many: 'No se pudieron leer {{count, number}} de elementos guardados y se dejaron fuera.',
  skipped_other: 'No se pudieron leer {{count, number}} elementos guardados y se dejaron fuera.',
  reviewTitle: '¿Restaurar esta copia de seguridad?',
  reviewDate: 'Esta copia es del {{date}}. Contiene:',
  artworks_one: '{{count, number}} obra guardada',
  artworks_many: '{{count, number}} de obras guardadas',
  artworks_other: '{{count, number}} obras guardadas',
  drafts_one: '{{count, number}} borrador recuperable',
  drafts_many: '{{count, number}} de borradores recuperables',
  drafts_other: '{{count, number}} borradores recuperables',
  settings: 'Tus ajustes de vista, tema e idioma',
  keeps:
    'Las obras y borradores guardados aquí que no están en la copia se conservan. Los ajustes de la copia sustituyen a los de aquí.',
  replacesArtworks_one: 'Al restaurar, esta obra guardada se sustituye por la versión de la copia:',
  replacesArtworks_many:
    'Al restaurar, estas {{count, number}} de obras guardadas se sustituyen por las versiones de la copia:',
  replacesArtworks_other:
    'Al restaurar, estas {{count, number}} obras guardadas se sustituyen por las versiones de la copia:',
  replacesDrafts_one: 'Al restaurar, este borrador se sustituye por el de la copia:',
  replacesDrafts_many:
    'Al restaurar, estos {{count, number}} de borradores se sustituyen por los de la copia:',
  replacesDrafts_other:
    'Al restaurar, estos {{count, number}} borradores se sustituyen por los de la copia:',
  confirm: 'Restaurar',
  confirmReplace: 'Sustituir y restaurar',
  restored: 'Copia de seguridad restaurada.',
  canceled: 'Restauración cancelada. No se cambió nada.',
  failed: 'No se pudo restaurar la copia, así que no se cambió nada. {{detail}}',
  refused: {
    malformed:
      'Este archivo no es una copia de seguridad del Creador de pixel art, o está dañado. No se cambió nada.',
    otherApp:
      'Este archivo es una copia de seguridad de <app>{{app}}</app>, no del Creador de pixel art. No se cambió nada.',
    newer:
      'Esta copia usa un formato más reciente del que esta versión del Creador de pixel art puede leer. No se cambió nada.',
  },
};

export default esBackup;
