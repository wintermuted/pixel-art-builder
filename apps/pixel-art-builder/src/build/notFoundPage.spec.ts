import { describe, expect, it } from 'vitest';
import { notFoundPage, notFoundPages } from './notFoundPage';

describe('notFoundPages', () => {
  it('writes only the English page in production', () => {
    const pages = notFoundPages('production', '/');

    expect(pages.map((page) => page.fileName)).toEqual(['404.html']);
    const [{ html }] = pages;
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain('<title>Page not found · Pixel Art Builder</title>');
    expect(html).toContain('<h1>Page not found</h1>');
    expect(html).toContain('<a href="/">Open Pixel Art Builder</a>');
  });

  it('links to the base path the site is served under', () => {
    const [{ html }] = notFoundPages('production', '/pixel-art-builder/');

    expect(html).toContain('<a href="/pixel-art-builder/">');
  });

  it('escapes text', () => {
    const [{ html }] = notFoundPages('production', '/"><script>/');

    expect(html).toContain('There&#39;s no page at this address.');
    expect(html).toContain('<a href="/&quot;&gt;&lt;script&gt;/">');
    expect(html).not.toContain('<script>');
  });

  it('adds a page in each pseudo-locale outside production', () => {
    const pages = notFoundPages('e2e', '/');

    expect(pages.map((page) => page.fileName)).toEqual([
      '404.html',
      'en-XA/404.html',
      'en-Arab/404.html',
    ]);
    const accented = pages[1].html;
    expect(accented).toContain('<html lang="en-XA" dir="ltr">');
    expect(accented).not.toContain('<h1>Page not found</h1>');
    const rtl = pages[2].html;
    expect(rtl).toContain('<html lang="en-Arab" dir="rtl">');
    expect(rtl).toContain('<a href="/">');
  });
});

describe('notFoundPage', () => {
  it('writes the pages for the resolved mode and base path', () => {
    const plugin = notFoundPage();
    const emitted: { fileName: string; source: string }[] = [];
    const configResolved = plugin.configResolved as (config: object) => void;
    const generateBundle = plugin.generateBundle as (this: object) => void;

    configResolved({ mode: 'e2e', base: '/pixel-art-builder/' });
    generateBundle.call({
      emitFile: (file: { fileName: string; source: string }) => emitted.push(file),
    });

    expect(emitted.map((file) => file.fileName)).toEqual([
      '404.html',
      'en-XA/404.html',
      'en-Arab/404.html',
    ]);
    expect(emitted[0].source).toContain('<a href="/pixel-art-builder/">');
  });
});
