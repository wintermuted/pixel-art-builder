import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

const appDirectory = import.meta.dirname;
const workspaceRoot = path.resolve(appDirectory, '../..');

/** The path the app is served under, such as `/pixel-art-builder/` on GitHub Pages. */
const base = process.env.BASE_PATH ?? '/';
if (!/^\/(?:[A-Za-z0-9._~-]+\/)*$/.test(base)) {
  throw new Error('BASE_PATH must be an absolute path ending in /');
}

// The Copilot canvas server (.github/extensions/pixel-art-builder/server.mjs) adds its
// backend plugin inline, so ordinary dev, test and build runs never load server code.
export default defineConfig({
  plugins: [react()],
  root: appDirectory,
  base,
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
