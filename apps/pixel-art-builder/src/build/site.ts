import type { Plugin } from 'vite';

/** The deploy settings that say where the site is served. */
export interface SiteEnv {
  /**
   * The path the site is served under, such as `/pixel-art-builder/`. Needed only when the site's
   * address isn't known; otherwise the path comes from `SITE_URL`.
   */
  BASE_PATH?: string;
  /**
   * The site's address, such as `https://example.com/pixel-art-builder/`. The build takes its base
   * path from it and gives it to link previews as `og:url`. Every other absolute URL the site
   * needs, such as a canonical link, `og:image` or a sitemap, comes from it too.
   */
  SITE_URL?: string;
}

const PATH_PATTERN = /^\/(?:[A-Za-z0-9._~-]+\/)*$/;

/**
 * Returns the site's address with a trailing slash, so page URLs resolve inside it.
 *
 * @param value - The `SITE_URL` setting. Empty or missing means the address isn't known.
 * @returns The address, or `undefined` when the setting is empty or missing.
 * @throws `Error` if the setting isn't an absolute `http` or `https` URL, or has a query or
 * fragment.
 */
export function siteUrl(value: string | undefined): string | undefined {
  const setting = value?.trim();
  if (!setting) return undefined;
  let url: URL;
  try {
    url = new URL(setting);
  } catch {
    throw new Error(
      `SITE_URL must be an absolute URL, such as https://example.com/app/: "${value}"`,
    );
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new Error(`SITE_URL must be an http or https URL: "${value}"`);
  if (url.search || url.hash)
    throw new Error(`SITE_URL can't have a query or fragment: "${value}"`);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

/**
 * Returns the path the site is served under, with a leading and trailing slash.
 *
 * It's `BASE_PATH` when that's set, otherwise the path of `SITE_URL`, otherwise `/`, so a build
 * without deploy settings works at a domain's root.
 *
 * @throws `Error` if `BASE_PATH` isn't an absolute path ending in `/`, or doesn't match the path
 * of `SITE_URL`, or if `SITE_URL` isn't valid (see {@link siteUrl}).
 */
export function basePath(env: SiteEnv): string {
  const url = siteUrl(env.SITE_URL);
  const urlPath = url === undefined ? undefined : new URL(url).pathname;
  const setting = env.BASE_PATH?.trim();
  const path = setting || urlPath || '/';
  if (!PATH_PATTERN.test(path))
    throw new Error(`BASE_PATH must be an absolute path ending in /, such as /app/: "${path}"`);
  if (setting && urlPath !== undefined && urlPath !== setting)
    throw new Error(`BASE_PATH "${setting}" doesn't match the path of SITE_URL, "${urlPath}"`);
  return path;
}

/**
 * Returns a Vite plugin that gives the editor's page its address as `og:url`, for link previews.
 *
 * It adds nothing when the address isn't known, as in development and the browser checks, and
 * leaves the Copilot canvas page, which only runs locally, as it is.
 *
 * @param url - The site's address from {@link siteUrl}, or `undefined` when it isn't known.
 */
export function siteUrlTag(url: string | undefined): Plugin {
  return {
    name: 'pixel-art-builder:site-url',
    transformIndexHtml(_html, { path }) {
      if (url === undefined || path !== '/index.html') return;
      return [{ tag: 'meta', attrs: { property: 'og:url', content: url }, injectTo: 'head' }];
    },
  };
}
