import { createInstance } from 'i18next';
import type { Plugin } from 'vite';
// The package's entry loads React and browser code, which the Vite config can't import.
import { PSEUDO_LOCALES, pseudoLocalizeCatalog } from '../../../../packages/i18n/src/pseudo-locale';
import en from '../i18n/locales/en';

/** The English catalog, in the shape the 404 page reads. */
type Catalog = typeof en;

/** The 404 page in one language, as the build writes it. */
export interface NotFoundPage {
  /** The page's BCP 47 language tag, such as `en-XA`. */
  language: string;
  /**
   * Where the build writes the page: `404.html` for English, and `<language>/404.html` for each
   * pseudo-locale, which the pseudo-locale checks open.
   */
  fileName: string;
  /** The page's HTML. */
  html: string;
}

/** Returns text with the characters that are special in HTML escaped. */
function escapeHtml(text: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, (character) => entities[character]);
}

/**
 * Returns the 404 page's HTML. The server shows it at the missing page's own address, at any
 * depth, so its link starts at the site's root instead of being relative.
 *
 * @param language - The page's BCP 47 language tag.
 * @param catalog - The language's catalog.
 * @param root - The site's path, such as `/` or `/pixel-art-builder/`.
 */
function notFoundHtml(language: string, catalog: Catalog, root: string): string {
  const text = (value: string) => escapeHtml(value);
  const dir = createInstance().dir(language);
  return `<!doctype html>
<html lang="${text(language)}" dir="${dir}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <meta name="color-scheme" content="light dark" />
    <title>${text(catalog.notFound.title)}</title>
    <style>
      :root {
        --bg: #ffffff;
        --text: #1f2328;
        --muted: #59636e;
        --accent: #0969da;
        --on-accent: #ffffff;
        font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
        line-height: 1.5;
        color: var(--text);
        background: var(--bg);
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #0d1117;
          --text: #e6edf3;
          --muted: #9198a1;
          --accent: #4493f8;
          --on-accent: #0d1117;
        }
      }
      body {
        margin: 0;
      }
      main {
        display: grid;
        gap: 1rem;
        justify-items: start;
        box-sizing: border-box;
        max-inline-size: 40rem;
        margin-inline: auto;
        padding: clamp(2.5rem, 8vw, 5rem) 1.5rem 3rem;
      }
      p {
        margin: 0;
      }
      .name {
        color: var(--muted);
        font-weight: 600;
      }
      h1 {
        margin: 0;
        font-size: clamp(2rem, 6vw, 3rem);
        line-height: 1.15;
      }
      a {
        display: inline-block;
        margin-block-start: 0.5rem;
        border-radius: 6px;
        padding: 0.6rem 1.2rem;
        color: var(--on-accent);
        background: var(--accent);
        font-weight: 600;
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }
      a:focus-visible {
        outline: 2px solid var(--text);
        outline-offset: 3px;
      }
    </style>
  </head>
  <body>
    <main>
      <p class="name">${text(catalog.app.title)}</p>
      <h1>${text(catalog.notFound.heading)}</h1>
      <p>${text(catalog.notFound.body)}</p>
      <a href="${text(root)}">${text(catalog.notFound.link)}</a>
    </main>
  </body>
</html>
`;
}

/**
 * Returns the 404 page in English and, for builds other than production, in each pseudo-locale.
 *
 * @param mode - The Vite mode. Production builds have no pseudo-locales.
 * @param root - The path the site is served under, such as `/` or `/pixel-art-builder/`. The
 * page's link goes there.
 */
export function notFoundPages(mode: string, root: string): NotFoundPage[] {
  const pages: NotFoundPage[] = [
    { language: 'en', fileName: '404.html', html: notFoundHtml('en', en, root) },
  ];
  if (mode === 'production') return pages;
  for (const language of Object.values(PSEUDO_LOCALES))
    pages.push({
      language,
      fileName: `${language}/404.html`,
      html: notFoundHtml(language, pseudoLocalizeCatalog(en, language), root),
    });
  return pages;
}

/**
 * Returns a Vite plugin that writes the 404 page into the build. Cloudflare's `404-page`
 * handling serves `404.html`, with status 404, for an address that has no file. The page's link
 * starts at the build's base path, so it works from a missing page at any depth.
 */
export function notFoundPage(): Plugin {
  let pages: NotFoundPage[] = [];
  return {
    name: 'pixel-art-builder:not-found-page',
    apply: 'build',
    configResolved(config) {
      pages = notFoundPages(config.mode, config.base);
    },
    generateBundle() {
      for (const { fileName, html } of pages)
        this.emitFile({ type: 'asset', fileName, source: html });
    },
  };
}
