import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { basePath, movedSettings, siteUrl, siteUrlTag } from './src/build/site';
import { notFoundPage } from './src/build/notFoundPage';

const appDirectory = import.meta.dirname;
const workspaceRoot = path.resolve(appDirectory, '../..');
// Only the release built for the old address sets MOVED_TO and MOVED_STOP_DATE, so only it shows
// the notice that the app has moved (see src/build/site.ts).
const moved = movedSettings(process.env.MOVED_TO, process.env.MOVED_STOP_DATE);

// The Copilot canvas server (.github/extensions/pixel-art-builder/server.mjs) adds its
// backend plugin inline, so ordinary dev, test and build runs never load server code.
export default defineConfig({
  plugins: [react(), siteUrlTag(siteUrl(process.env.SITE_URL), moved), notFoundPage()],
  define: { __MOVED__: JSON.stringify(moved ?? null) },
  root: appDirectory,
  // Where the site is served comes only from deploy settings, SITE_URL or BASE_PATH, so a build
  // without them works at a domain's root (see src/build/site.ts).
  base: basePath(process.env),
  server: {
    port: 3100,
    strictPort: false,
    fs: {
      strict: true,
      // Only the app's own files and the workspace packages it imports: the workspace root also
      // holds the canvas's pixel-art/ artwork, git data and configuration, none of which may be
      // readable over HTTP.
      allow: [
        'apps/pixel-art-builder/index.html',
        'apps/pixel-art-builder/canvas.html',
        'apps/pixel-art-builder/src',
        'packages/canvas/src',
        'packages/i18n/src',
        'node_modules',
      ].map((entry) => path.resolve(workspaceRoot, entry)),
    },
  },
  build: {
    outDir: path.resolve(workspaceRoot, 'dist/pixel-art-builder'),
    emptyOutDir: true,
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    css: true,
    include: ['src/**/*.spec.{ts,tsx}', 'canvas-server/**/*.spec.ts'],
  },
});
