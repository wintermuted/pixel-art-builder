// @vitest-environment node
import { readFile } from 'node:fs/promises';
import type { HtmlTagDescriptor, IndexHtmlTransformContext, Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { basePath, siteUrl } from './site';

/** Returns vite.config.ts as it loads with only the given deploy settings. */
async function loadConfig(env: { BASE_PATH?: string; SITE_URL?: string }): Promise<UserConfig> {
  vi.stubEnv('BASE_PATH', env.BASE_PATH);
  vi.stubEnv('SITE_URL', env.SITE_URL);
  vi.resetModules();
  return (await import('../../vite.config')).default as UserConfig;
}

/** Returns the plugins in Vite's `plugins` option, which can nest them in arrays. */
function flattenPlugins(option: unknown): Plugin[] {
  if (Array.isArray(option)) return option.flatMap(flattenPlugins);
  return option ? [option as Plugin] : [];
}

/** Returns the `og:url` the config's plugins give the page at `path`, or `undefined` if none. */
async function ogUrl(config: UserConfig, path: string): Promise<string | undefined> {
  const plugin = flattenPlugins(config.plugins).find(
    (candidate) => candidate.name === 'pixel-art-builder:site-url',
  );
  const hook = plugin?.transformIndexHtml;
  if (typeof hook !== 'function') throw new Error('vite.config.ts has no site-url plugin');
  const context = { path, filename: path } as IndexHtmlTransformContext;
  const tags = ((await hook.call({} as never, '', context)) ?? []) as HtmlTagDescriptor[];
  return tags.find((tag) => tag.attrs?.property === 'og:url')?.attrs?.content as string | undefined;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

// The first test loads vite.config.ts and its plugins from cold, which can take several seconds.
describe('vite.config.ts', { timeout: 30_000 }, () => {
  it('builds for a domain root without deploy settings', async () => {
    const config = await loadConfig({});

    expect(config.base).toBe('/');
    expect(await ogUrl(config, '/index.html')).toBeUndefined();
  });

  it('builds under the path of SITE_URL and gives the editor that address', async () => {
    const config = await loadConfig({
      SITE_URL: 'https://wintermuted.github.io/pixel-art-builder',
    });

    expect(config.base).toBe('/pixel-art-builder/');
    expect(await ogUrl(config, '/index.html')).toBe(
      'https://wintermuted.github.io/pixel-art-builder/',
    );
    expect(await ogUrl(config, '/canvas.html')).toBeUndefined();
  });

  it('builds for a domain root when SITE_URL is one', async () => {
    const config = await loadConfig({ SITE_URL: 'https://pixels.example' });

    expect(config.base).toBe('/');
    expect(await ogUrl(config, '/index.html')).toBe('https://pixels.example/');
  });

  it("builds under BASE_PATH when the site's address isn't known", async () => {
    const config = await loadConfig({ BASE_PATH: '/under/a/path/' });

    expect(config.base).toBe('/under/a/path/');
    expect(await ogUrl(config, '/index.html')).toBeUndefined();
  });

  it('refuses to load with a mistyped setting', async () => {
    await expect(loadConfig({ SITE_URL: 'pixels.example' })).rejects.toThrow(/SITE_URL/);
  });
});

describe('deploy settings', () => {
  it('accept a BASE_PATH that matches the path of SITE_URL', () => {
    expect(basePath({ BASE_PATH: '/app/', SITE_URL: 'https://example.com/app' })).toBe('/app/');
  });

  it.each([
    [
      "a BASE_PATH that doesn't match SITE_URL",
      { BASE_PATH: '/other/', SITE_URL: 'https://example.com/app/' },
    ],
    ['a relative BASE_PATH', { BASE_PATH: 'app/' }],
    ['a BASE_PATH without a trailing slash', { BASE_PATH: '/app' }],
    ['a SITE_URL without a scheme', { SITE_URL: 'example.com/app/' }],
    ["a SITE_URL that isn't a web address", { SITE_URL: 'ftp://example.com/app/' }],
    ['a SITE_URL with a query', { SITE_URL: 'https://example.com/app/?ref=1' }],
  ])('refuse %s', (_case, env) => {
    expect(() => basePath(env)).toThrow(Error);
  });

  it('treat an empty SITE_URL as unknown', () => {
    expect(siteUrl('  ')).toBeUndefined();
  });
});

describe('index.html', () => {
  it('names no host, so the build can give it any address', async () => {
    const html = await readFile(new URL('../../index.html', import.meta.url), 'utf8');

    expect(html).not.toMatch(/\bhttps?:\/\//);
  });
});
