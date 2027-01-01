import { defineConfig, devices } from '@playwright/test';
import { MOVED, OLD_ADDRESS } from './e2e/movedRelease';

// Checks the old GitHub Pages address's last release, with the notice that the app has moved. It's
// built as CI's manual run on main builds it, for the old address with the notice turned on, but
// in `e2e` mode, which keeps the pseudo-locales, and in its own folder. Run with `npm run e2e`.
const PORT = 4175;
const base = new URL(OLD_ADDRESS).pathname;
const OUT_DIR = '../../dist/pixel-art-builder-moved';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'moved-notice.e2e.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // The trailing slash keeps Vite's base path when a test opens a relative route.
    baseURL: `http://127.0.0.1:${PORT}${base}`,
    ...devices['Desktop Chrome'],
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'moved-notice' }],
  webServer: {
    command: `npx vite build --mode e2e --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --host 127.0.0.1 --port ${PORT} --strictPort`,
    env: {
      SITE_URL: OLD_ADDRESS,
      BASE_PATH: '',
      MOVED_TO: MOVED.to,
      MOVED_STOP_DATE: MOVED.stopDate,
    },
    url: `http://127.0.0.1:${PORT}${base}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Stops the server with SIGINT, so `vite preview` removes its lock. See playwright.config.ts.
    gracefulShutdown: { signal: 'SIGINT', timeout: 10_000 },
  },
});
