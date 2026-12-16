import { describe, expect, it } from 'vitest';
import type { BrowserCommand } from '../../../src/page/open-in-browser.js';
import { presentPage } from '../../../src/page/present-page.js';
import { MISSING_BROWSER, TestBrowser } from '../../support/helpers/test-browser.js';

const PAGE_URL = 'http://127.0.0.1:4870/#token=secret';
const LINK_LINE = `Pairview is running at ${PAGE_URL}`;

async function present(
  browserCommand: BrowserCommand,
  opensBrowser: boolean,
): Promise<readonly string[]> {
  const lines: string[] = [];

  await presentPage({
    url: PAGE_URL,
    opensBrowser,
    browserCommands: [browserCommand],
    print: (line) => lines.push(line),
  });

  return lines;
}

describe('presentPage', () => {
  it('prints the link and opens it in the browser', async () => {
    const browser = new TestBrowser();

    expect(await present(browser.command, true)).toEqual([LINK_LINE]);
    expect(browser.readLinks()).toEqual([PAGE_URL]);
  });

  it('only prints the link when asked not to open it', async () => {
    const browser = new TestBrowser();

    expect(await present(browser.command, false)).toEqual([LINK_LINE]);
    expect(browser.readLinks()).toEqual([]);
  });

  it('says so when no browser opens', async () => {
    const lines = await present(MISSING_BROWSER, true);

    expect(lines).toEqual([LINK_LINE, expect.stringContaining('No browser could be opened')]);
  });
});
