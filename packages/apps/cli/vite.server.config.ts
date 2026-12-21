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
    // Each command's code is its own file, loaded when the command runs. They sit next to main.js,
    // since they find package.json and the page's folder from where they are.
    rolldownOptions: { output: { chunkFileNames: '[name]-[hash].js' } },
  },
});
