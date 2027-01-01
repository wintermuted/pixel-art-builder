import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
const csp = headers.match(/^\s+Content-Security-Policy: (.+)$/m)?.[1];
const listUrl = 'https://jnyeholt.io/apps.json';
const icon = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';

for (const location of ['editor', 'asset credits'] as const) {
  test(`the ${location} switcher loads the live list under the site's CSP`, async ({ page }) => {
    expect(csp).toBeTruthy();
    // Vite preview does not apply Cloudflare's _headers file.
    await page.route('**/*', async (route) => {
      if (route.request().isNavigationRequest()) {
        const response = await route.fetch();
        await route.fulfill({
          response,
          headers: { ...response.headers(), 'content-security-policy': csp! },
        });
      } else {
        await route.continue();
      }
    });
    await page.route(listUrl, (route) =>
      route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: [{ id: 'test-app', name: 'Live Test App', url: 'https://test.jnyeholt.io/', icon }],
      }),
    );

    await page.goto('./?lng=en');
    await page.getByRole('heading', { name: 'Pixel Art Builder' }).waitFor();
    if (location === 'asset credits') {
      await page.getByRole('button', { name: 'Asset credits' }).click();
      await page.getByRole('button', { name: 'Back to editor' }).waitFor();
    }

    const switcher = page.locator('footer wm-app-switcher');
    const button = switcher.getByRole('button', { name: 'Switch apps' });
    const response = page.waitForResponse(listUrl);
    await button.focus();
    expect((await response).ok()).toBe(true);
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    const link = switcher.getByRole('link', { name: 'Live Test App' });
    await expect(link).toHaveAttribute('href', 'https://test.jnyeholt.io/');
    await expect
      .poll(() => link.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    const shortcutPrevented = await button.evaluate((element) => {
      const event = new KeyboardEvent('keydown', {
        key: 's',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      element.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(shortcutPrevented).toBe(false);
    await button.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });
}
