import { defaultServerConditions, defineConfig } from 'vite';

// Vite bundles everything the command imports, libraries included, so npm installs one package
// and the command starts faster (ADR-007).
export default defineConfig({
  ssr: {
    noExternal: true,
    resolve: { conditions: ['@pairview/source', ...defaultServerConditions] },
  },
  build: {
    ssr: 'src/main.ts',
    outDir: 'dist',
    target: 'node26',
    // The bundled libraries ask for their license texts to come with them.
    license: { fileName: 'third-party-licenses.md' },
  },
});
