import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AddressFile } from '../../../src/page/address-file.js';
import { createOpenReview, type OpenReviewDependencies } from '../../../src/page/open-review.js';
import { MISSING_BROWSER, TestBrowser } from '../../support/helpers/test-browser.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const OTHER_PROCESS = 3001;
const QUICK_LIMITS = Object.freeze({ startMs: 300, pollMs: 10 });

function readsAddressAt(path: string): AddressFile {
  return new AddressFile(path, OTHER_PROCESS);
}

function createReviewLinkOf(app: TestApp): string {
  return `${app.origin}/#token=${app.token}&review=review-1`;
}

// Stands in for starting the page: counts the starts and, when given a page, writes its address.
class TestPageStarter {
  starts = 0;

  constructor(
    private readonly addressPath: string,
    private readonly page: TestApp | null,
  ) {}

  readonly startPage = (): void => {
    this.starts += 1;

    if (this.page === null) return;

    const { origin, token } = this.page;
    new AddressFile(this.addressPath, OTHER_PROCESS).write({ origin, token });
  };
}

function createDependencies(
  addressPath: string,
  browser: TestBrowser,
  starter: TestPageStarter,
): OpenReviewDependencies {
  return {
    addressFile: readsAddressAt(addressPath),
    browserCommands: [browser.command],
    startPage: starter.startPage,
    limits: QUICK_LIMITS,
  };
}

describe('openReview', () => {
  it('opens the review on the running page', async () => {
    const app = await TestApp.start();
    const browser = new TestBrowser();
    const starter = new TestPageStarter(app.addressPath, null);
    const openReview = createOpenReview(createDependencies(app.addressPath, browser, starter));

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([createReviewLinkOf(app)]);
  });

  it('does not start a page when one is running', async () => {
    const app = await TestApp.start();
    const starter = new TestPageStarter(app.addressPath, null);
    const openReview = createOpenReview(
      createDependencies(app.addressPath, new TestBrowser(), starter),
    );

    await openReview('review-1');

    expect(starter.starts).toBe(0);
  });

  it('starts the page when none is running, then opens the review on it', async () => {
    const app = await TestApp.start();
    const addressPath = join(createTempFolder(), 'address.json');
    const browser = new TestBrowser();
    const starter = new TestPageStarter(addressPath, app);
    const openReview = createOpenReview(createDependencies(addressPath, browser, starter));

    const opening = await openReview('review-1');

    expect(starter.starts).toBe(1);
    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([createReviewLinkOf(app)]);
  });

  it('opens nothing when the page it started never comes up', async () => {
    const addressPath = join(createTempFolder(), 'address.json');
    const browser = new TestBrowser();
    const starter = new TestPageStarter(addressPath, null);
    const openReview = createOpenReview(createDependencies(addressPath, browser, starter));

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'no-page' });
    expect(browser.readLinks()).toEqual([]);
  });

  it('gives the link when no browser opens it', async () => {
    const app = await TestApp.start();
    const starter = new TestPageStarter(app.addressPath, null);
    const openReview = createOpenReview({
      ...createDependencies(app.addressPath, new TestBrowser(), starter),
      browserCommands: [MISSING_BROWSER],
    });

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'no-browser', link: createReviewLinkOf(app) });
  });
});
