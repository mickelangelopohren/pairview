import { playwright } from '@vitest/browser-playwright';
import type { Frame, Page } from 'playwright';
import { defineConfig } from 'vitest/config';
import type { BrowserProviderOption } from 'vitest/node';

async function testerFrame(page: Page): Promise<Frame> {
  const iframe = await page.locator('iframe[data-vitest="true"]').last().elementHandle();
  try {
    const frame = await iframe.contentFrame();
    if (frame) return frame;
  } finally {
    await iframe.dispose();
  }
  throw new Error('The Vitest tester iframe has no frame');
}

function withTesterFrameFromDom<T extends object>(
  provider: BrowserProviderOption<T>,
): BrowserProviderOption<T> {
  return {
    ...provider,
    providerFactory(project) {
      const instance = provider.providerFactory(project);
      const commandsContext = instance.getCommandsContext.bind(instance);
      instance.getCommandsContext = (sessionId) => {
        const context = commandsContext(sessionId);
        return Object.assign(context, { frame: () => testerFrame(context.page as Page) });
      };
      return instance;
    },
  };
}

export default defineConfig({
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
            provider:
              process.env.SPIKE_WRAP === '1' ? withTesterFrameFromDom(playwright()) : playwright(),
            viewport: { width: 1400, height: 850 },
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
