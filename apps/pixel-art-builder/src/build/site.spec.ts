// @vitest-environment node
import { readFile } from 'node:fs/promises';
import type { HtmlTagDescriptor, IndexHtmlTransformContext, Plugin, UserConfig } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { basePath, movedSettings, siteUrl } from './site';

/** The deploy settings vite.config.ts reads. */
interface Env {
  BASE_PATH?: string;
  SITE_URL?: string;
  MOVED_TO?: string;
  MOVED_STOP_DATE?: string;
}

/** Returns vite.config.ts as it loads with only the given deploy settings. */
async function loadConfig(env: Env): Promise<UserConfig> {
  vi.stubEnv('BASE_PATH', env.BASE_PATH);
  vi.stubEnv('SITE_URL', env.SITE_URL);
  vi.stubEnv('MOVED_TO', env.MOVED_TO);
  vi.stubEnv('MOVED_STOP_DATE', env.MOVED_STOP_DATE);
  vi.resetModules();
  return (await import('../../vite.config')).default as UserConfig;
}

/** Returns the plugins in Vite's `plugins` option, which can nest them in arrays. */
function flattenPlugins(option: unknown): Plugin[] {
  if (Array.isArray(option)) return option.flatMap(flattenPlugins);
  return option ? [option as Plugin] : [];
}

/** Returns the tags the config's site-url plugin adds to the page at `path`. */
async function siteTags(config: UserConfig, path: string): Promise<HtmlTagDescriptor[]> {
  const plugin = flattenPlugins(config.plugins).find(
    (candidate) => candidate.name === 'pixel-art-builder:site-url',
  );
  const hook = plugin?.transformIndexHtml;
  if (typeof hook !== 'function') throw new Error('vite.config.ts has no site-url plugin');
  const context = { path, filename: path } as IndexHtmlTransformContext;
  return ((await hook.call({} as never, '', context)) ?? []) as HtmlTagDescriptor[];
}

/** Returns the `og:url` the config's plugins give the page at `path`, or `undefined` if none. */
async function ogUrl(config: UserConfig, path: string): Promise<string | undefined> {
  const tags = await siteTags(config, path);
  return tags.find((tag) => tag.attrs?.property === 'og:url')?.attrs?.content as string | undefined;
}

/** Returns the canonical URL the config's plugins give the page at `path`, or `undefined`. */
async function canonical(config: UserConfig, path: string): Promise<string | undefined> {
  const tags = await siteTags(config, path);
  return tags.find((tag) => tag.attrs?.rel === 'canonical')?.attrs?.href as string | undefined;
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

  it('leaves the moved notice out unless both MOVED settings are set', async () => {
    const config = await loadConfig({ SITE_URL: 'https://pixels.example' });

    expect(config.define).toStrictEqual({ __MOVED__: 'null' });
    expect(await canonical(config, '/index.html')).toBeUndefined();
  });

  it("builds the old address's last release with the notice, pointing at the new address", async () => {
    const config = await loadConfig({
      SITE_URL: 'https://wintermuted.github.io/pixel-art-builder/',
      MOVED_TO: 'https://pixel-art-builder.jnyeholt.io',
      MOVED_STOP_DATE: '2027-03-30',
    });

    expect(config.base).toBe('/pixel-art-builder/');
    expect(JSON.parse(config.define!.__MOVED__)).toStrictEqual({
      to: 'https://pixel-art-builder.jnyeholt.io/',
      stopDate: '2027-03-30',
    });
    expect(await ogUrl(config, '/index.html')).toBe('https://pixel-art-builder.jnyeholt.io/');
    expect(await canonical(config, '/index.html')).toBe('https://pixel-art-builder.jnyeholt.io/');
    expect(await siteTags(config, '/canvas.html')).toStrictEqual([]);
  });

  it('refuses to load with a mistyped MOVED setting', async () => {
    await expect(
      loadConfig({ MOVED_TO: 'https://pixel-art-builder.jnyeholt.io/', MOVED_STOP_DATE: '' }),
    ).rejects.toThrow(/MOVED_TO and MOVED_STOP_DATE/);
  });
});

describe('movedSettings', () => {
  it.each([
    [undefined, undefined],
    ['', ' '],
  ])('turns the notice off when neither is set: %j, %j', (to, stopDate) => {
    expect(movedSettings(to, stopDate)).toBeUndefined();
  });

  it('reads the new address, ending in a slash, and the stop date', () => {
    expect(movedSettings(' https://pixel-art-builder.jnyeholt.io ', '2027-03-30 ')).toStrictEqual({
      to: 'https://pixel-art-builder.jnyeholt.io/',
      stopDate: '2027-03-30',
    });
  });

  it.each([
    ['https://pixel-art-builder.jnyeholt.io/', undefined, 'must be set together'],
    [undefined, '2027-03-30', 'must be set together'],
    ['pixel-art-builder.jnyeholt.io', '2027-03-30', 'must be an absolute URL'],
    ['http://pixel-art-builder.jnyeholt.io/', '2027-03-30', 'must be an https URL'],
    ['https://pixel-art-builder.jnyeholt.io/?from=pages', '2027-03-30', "can't have a query"],
    ['https://pixel-art-builder.jnyeholt.io/#top', '2027-03-30', "can't have a query"],
    ['https://pixel-art-builder.jnyeholt.io/', '30/03/2027', 'must be a day'],
    ['https://pixel-art-builder.jnyeholt.io/', '2027-02-30', 'must be a day'],
  ])('fails the build on %j and %j', (to, stopDate, problem) => {
    expect(() => movedSettings(to, stopDate)).toThrow(problem);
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
