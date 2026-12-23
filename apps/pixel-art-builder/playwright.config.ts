import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;
const base = process.env.BASE_PATH ?? '/';
// Production builds drop the pseudo-locales, so the pages are served from an `e2e` mode build,
// in its own folder so dist/pixel-art-builder stays a production build.
const OUT_DIR = '../../dist/pixel-art-builder-e2e';

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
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
  projects: [
    // The page scans run once per color theme, so the WCAG checks badge can count themes.
    {
      name: 'light',
      testMatch: 'a11y.e2e.ts',
      use: { colorScheme: 'light' },
    },
    {
      name: 'dark',
      testMatch: 'a11y.e2e.ts',
      use: { colorScheme: 'dark' },
    },
    { name: 'pseudo-locale', testMatch: 'pseudo-locale.e2e.ts' },
  ],
  webServer: {
    command: `npx vite build --mode e2e --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}${base}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Playwright kills the server with SIGKILL by default, which leaves Vite's command lock
    // behind, so the next Playwright run in the same job finds a stale "preview process". On
    // SIGINT, Vite removes its lock before exiting.
    gracefulShutdown: { signal: 'SIGINT', timeout: 5_000 },
  },
});
