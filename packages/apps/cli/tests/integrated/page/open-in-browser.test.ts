import { describe, expect, it } from 'vitest';
import { openInBrowser } from '../../../src/page/open-in-browser.js';
import {
  BLOCKED_BROWSER,
  MISSING_BROWSER,
  TestBrowser,
} from '../../support/helpers/test-browser.js';

const LINK = 'http://127.0.0.1:4870/#token=secret&review=review-1';
const FAILS = 1;

describe('openInBrowser', () => {
  it('opens the link with the first command', async () => {
    const browser = new TestBrowser();

    const opened = await openInBrowser(LINK, [browser.command]);

    expect(opened).toBe(true);
    expect(browser.readLinks()).toEqual([LINK]);
  });

  it('tries the next command when one is not installed', async () => {
    const browser = new TestBrowser();

    const opened = await openInBrowser(LINK, [MISSING_BROWSER, browser.command]);

    expect(opened).toBe(true);
    expect(browser.readLinks()).toEqual([LINK]);
  });

  it('tries the next command when the computer blocks one', async () => {
    const browser = new TestBrowser();

    const opened = await openInBrowser(LINK, [BLOCKED_BROWSER, browser.command]);

    expect(opened).toBe(true);
    expect(browser.readLinks()).toEqual([LINK]);
  });

  it('tries the next command when one fails', async () => {
    const failing = new TestBrowser(FAILS);
    const browser = new TestBrowser();

    await openInBrowser(LINK, [failing.command, browser.command]);

    expect(browser.readLinks()).toEqual([LINK]);
  });

  it('stops at the first command that opens the link', async () => {
    const first = new TestBrowser();
    const second = new TestBrowser();

    await openInBrowser(LINK, [first.command, second.command]);

    expect(second.readLinks()).toEqual([]);
  });

  it('says so when no command opens the link', async () => {
    const failing = new TestBrowser(FAILS);

    const opened = await openInBrowser(LINK, [MISSING_BROWSER, BLOCKED_BROWSER, failing.command]);

    expect(opened).toBe(false);
  });

  it('takes a command that keeps running as the browser itself', async () => {
    const runningBrowser = {
      command: process.execPath,
      args: ['-e', 'setTimeout(() => {}, 1000)'],
    };

    const opened = await openInBrowser(LINK, [runningBrowser], { settleMs: 50 });

    expect(opened).toBe(true);
  });
});
