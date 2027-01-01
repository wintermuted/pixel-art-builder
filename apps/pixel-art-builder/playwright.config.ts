import { defineConfig, devices } from '@playwright/test';
import { basePath } from './src/build/site';

const PORT = 4174;
// The same path the build serves the pages under, from SITE_URL or BASE_PATH, or `/` without them.
const base = basePath(process.env);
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
    { name: 'pseudo-locale', testMatch: ['pseudo-locale.e2e.ts', 'app-switcher.e2e.ts'] },
  ],
  webServer: {
    command: `npx vite build --mode e2e --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}${base}`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Stops the server with SIGINT, so `vite preview` removes its lock as it exits. Vite 8.4 refuses
    // to start a second preview for the project while the lock's process looks alive, and in CI's
    // container a SIGKILLed preview stays a zombie, which does.
    gracefulShutdown: { signal: 'SIGINT', timeout: 10_000 },
  },
});
