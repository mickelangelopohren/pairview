import type { Frame, Page } from 'playwright';
import type { BrowserProviderOption } from 'vitest/node';

// Works around a Vitest bug that lost the test's iframe under load: see "Workarounds" in
// CONTRIBUTING.md. Remove it once Vitest fixes
// https://github.com/vitest-dev/vitest/issues/11876 and
// https://github.com/vitest-dev/vitest/issues/11928.
export function withTesterFrameFromDom<Options extends object>(
  provider: BrowserProviderOption<Options>,
): BrowserProviderOption<Options> {
  return {
    ...provider,
    providerFactory(project) {
      const instance = provider.providerFactory(project);
      const createCommandsContext = instance.getCommandsContext.bind(instance);

      instance.getCommandsContext = (sessionId) => {
        const context = createCommandsContext(sessionId);

        return Object.assign(context, { frame: () => findTesterFrame(context.page as Page) });
      };

      return instance;
    },
  };
}

// The orchestrator page holds one tester iframe at a time; last() only keeps Playwright's strict
// mode from failing while an old one is being removed.
async function findTesterFrame(page: Page): Promise<Frame> {
  const iframe = await page.locator('iframe[data-vitest="true"]').last().elementHandle();

  try {
    const frame = await iframe.contentFrame();

    if (frame !== null) return frame;
  } finally {
    await iframe.dispose();
  }

  throw new Error('The Vitest tester iframe has no frame.');
}
