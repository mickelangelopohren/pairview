import { defaultServerConditions, defineConfig } from 'vite';

// Vite bundles the workspace packages, which are not on npm, and leaves out the libraries listed in
// package.json: npm installs those, so their fixes reach users without a new Pairview release.
export default defineConfig({
  ssr: {
    resolve: { conditions: ['@pairview/source', ...defaultServerConditions] },
  },
  build: {
    ssr: 'src/main.ts',
    outDir: 'dist',
    target: 'node26',
  },
});
