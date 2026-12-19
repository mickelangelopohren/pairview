import { playwright } from '@vitest/browser-playwright';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';
import { withTesterFrameFromDom } from './tests/support/helpers/tester-frame-from-dom.js';

// The page leaves highlight.js out: see src/highlight/no-lowlight.ts. The tests use the same stand-in.
const NO_LOWLIGHT = {
  find: /^lowlight$/,
  replacement: join(import.meta.dirname, 'src/highlight/no-lowlight.ts'),
};

export default defineConfig({
  resolve: { alias: [NO_LOWLIGHT] },
  test: {
    projects: [
      {
        test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] },
      },
      {
        // Found while tests run, they would make the browser reload in the middle of one.
        optimizeDeps: { include: ['react', 'react/jsx-dev-runtime', 'react-dom/client'] },
        test: {
          name: 'integrated',
          include: ['tests/integrated/**/*.test.tsx'],
          setupFiles: ['tests/support/helpers/reset-browser.ts'],
          expect: { poll: { timeout: 3000 } },
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: withTesterFrameFromDom(playwright()),
            viewport: { width: 1400, height: 850 },
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
