import type { Frame, Page } from 'playwright';
import type { BrowserProviderOption } from 'vitest/node';

// A workaround for a Vitest bug: remove it once Vitest fixes
// https://github.com/vitest-dev/vitest/issues/11876 and
// https://github.com/vitest-dev/vitest/issues/11928.
//
// @vitest/browser-playwright finds a test file's iframe by its name, which every such iframe
// shares. When one browser page runs several test files in a row, a loaded machine can return the
// previous file's removed iframe, or none, and the file's first click, key press or drag fails with
// "Frame was detached" or "Cannot find vitest-iframe". That failed our CI now and then. Taking the
// iframe from the page's DOM instead fixed every run in a spike that forced the race.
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
