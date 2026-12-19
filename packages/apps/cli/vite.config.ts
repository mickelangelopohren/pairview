import react from '@vitejs/plugin-react';
import { join } from 'node:path';
import { defaultClientConditions, defineConfig } from 'vite';

export default defineConfig({
  root: join(import.meta.dirname, 'web'),
  plugins: [react()],
  resolve: {
    conditions: ['@pairview/source', ...defaultClientConditions],
    // Leaves highlight.js out of the page: see no-lowlight.ts in the web app.
    alias: [{ find: /^lowlight$/, replacement: '@pairview/web/no-lowlight' }],
  },
  build: {
    outDir: join(import.meta.dirname, 'dist/web'),
    emptyOutDir: true,
    // The bundled libraries ask for their license texts to come with them.
    license: { fileName: 'third-party-licenses.md' },
    // The app is read from this computer, so its size matters little.
    chunkSizeWarningLimit: 2000,
  },
});
