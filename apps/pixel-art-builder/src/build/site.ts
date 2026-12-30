import type { HtmlTagDescriptor, Plugin } from 'vite';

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
 * Where the app has moved, for the notice that only the old address's last release shows (corpo's
 * hosting runbook, step 4).
 */
export interface MovedSettings {
  /** The new address, with a trailing slash, such as `https://pixel-art-builder.jnyeholt.io/`. */
  to: string;
  /** The day the old address stops serving the app, as `YYYY-MM-DD`, such as `2027-03-30`. */
  stopDate: string;
}

/**
 * Returns where the app has moved, from the `MOVED_TO` and `MOVED_STOP_DATE` build settings. Only
 * the release built for the old address sets them, so only it shows the notice.
 *
 * @param to - `MOVED_TO`, the new address, such as `https://pixel-art-builder.jnyeholt.io/`.
 * @param stopDate - `MOVED_STOP_DATE`, the day the old address stops serving the app, such as
 * `2027-03-30`.
 * @returns The settings, or `undefined` when neither is set, as in every other build.
 * @throws `Error` if only one is set, the address isn't an absolute `https` URL without a query or
 * fragment, or the date isn't a real `YYYY-MM-DD` day, so a mistyped setting fails the build
 * instead of publishing a wrong notice.
 */
export function movedSettings(
  to: string | undefined,
  stopDate: string | undefined,
): MovedSettings | undefined {
  const address = to?.trim();
  const date = stopDate?.trim();
  if (!address && !date) return undefined;
  if (!address || !date)
    throw new Error('MOVED_TO and MOVED_STOP_DATE must be set together, or not at all.');
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    throw new Error(`MOVED_TO must be an absolute URL, such as https://example.com/: "${to}"`);
  }
  if (url.protocol !== 'https:') throw new Error(`MOVED_TO must be an https URL: "${to}"`);
  if (url.search || url.hash) throw new Error(`MOVED_TO can't have a query or fragment: "${to}"`);
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : undefined;
  if (!day || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== date)
    throw new Error(`MOVED_STOP_DATE must be a day such as 2027-03-30: "${stopDate}"`);
  return { to: url.href, stopDate: date };
}

/**
 * Returns a Vite plugin that gives the editor's page its address as `og:url`, for link previews.
 *
 * In the old address's last release, the page names the new address instead, as its `og:url`
 * and its canonical URL, so search engines and link previews prefer the new address (corpo's
 * search standard). It adds nothing when the address isn't known, as in development and the
 * browser checks, and leaves the Copilot canvas page, which only runs locally, as it is.
 *
 * @param url - The site's address from {@link siteUrl}, or `undefined` when it isn't known.
 * @param moved - Where the app has moved, from {@link movedSettings}, in the old address's last
 * release only.
 */
export function siteUrlTag(url: string | undefined, moved?: MovedSettings): Plugin {
  return {
    name: 'pixel-art-builder:site-url',
    transformIndexHtml(_html, { path }) {
      const address = moved?.to ?? url;
      if (address === undefined || path !== '/index.html') return;
      const tags: HtmlTagDescriptor[] = [
        { tag: 'meta', attrs: { property: 'og:url', content: address }, injectTo: 'head' },
      ];
      if (moved)
        tags.push({ tag: 'link', attrs: { rel: 'canonical', href: moved.to }, injectTo: 'head' });
      return tags;
    },
  };
}
