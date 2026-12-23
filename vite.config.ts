import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

const packageDirectory = import.meta.dirname;

// The Copilot canvas server (.github/extensions/pixel-art-builder/server.mjs) adds its
// backend plugin inline, so ordinary dev, test and build runs never load server code.
export default defineConfig({
  plugins: [react()],
  root: packageDirectory,
  base: process.env.VITE_BASE_URL || '/',
  server: {
    port: 3100,
    strictPort: false,
    fs: {
      strict: true,
      // Only the app's own files: the repository root also holds the canvas's pixel-art/
      // artwork, git data and configuration, none of which may be readable over HTTP.
      allow: ['index.html', 'canvas.html', 'src', 'node_modules'].map((entry) =>
        path.resolve(packageDirectory, entry),
      ),
    },
  },
  build: {
    outDir: 'build',
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    css: true,
  },
});
