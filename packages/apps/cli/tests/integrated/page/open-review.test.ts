import { describe, expect, it } from 'vitest';
import { createOpenReview, type OpenReviewDependencies } from '../../../src/page/open-review.js';
import { openPageAddresses } from '../../support/helpers/open-page-addresses.js';
import { MISSING_BROWSER, TestBrowser } from '../../support/helpers/test-browser.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';
import { makeWallClockJump } from '../../support/helpers/wall-clock.js';

const QUICK_LIMITS = Object.freeze({ startMs: 300, pollMs: 10 });

function createReviewLinkOf(app: TestApp): string {
  return `${app.origin}/#token=${app.token}&review=review-1`;
}

// Stands in for starting the page: notes the review of each start and, when given a page, writes
// its address.
class TestPageStarter {
  readonly startedFor: string[] = [];

  constructor(
    private readonly pagesFolder: string,
    private readonly page: TestApp | null,
  ) {}

  readonly startPage = (reviewId: string): void => {
    this.startedFor.push(reviewId);

    if (this.page === null) return;

    const { origin, token } = this.page;
    openPageAddresses(this.pagesFolder).write({ origin, token });
  };
}

function createDependencies(
  pagesFolder: string,
  browser: TestBrowser,
  starter: TestPageStarter,
): OpenReviewDependencies {
  return {
    pageAddresses: openPageAddresses(pagesFolder),
    browserCommands: [browser.command],
    startPage: starter.startPage,
    limits: QUICK_LIMITS,
  };
}

describe('openReview', () => {
  it('opens the review on the running page', async () => {
    const app = await TestApp.start();
    const browser = new TestBrowser();
    const starter = new TestPageStarter(app.pagesFolder, null);
    const openReview = createOpenReview(createDependencies(app.pagesFolder, browser, starter));

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([createReviewLinkOf(app)]);
  });

  it('does not start a page when one is running', async () => {
    const app = await TestApp.start();
    const starter = new TestPageStarter(app.pagesFolder, null);
    const openReview = createOpenReview(
      createDependencies(app.pagesFolder, new TestBrowser(), starter),
    );

    await openReview('review-1');

    expect(starter.startedFor).toEqual([]);
  });

  it('starts the page for the review when none is running, then opens it there', async () => {
    const app = await TestApp.start();
    const pagesFolder = createTempFolder();
    const browser = new TestBrowser();
    const starter = new TestPageStarter(pagesFolder, app);
    const openReview = createOpenReview(createDependencies(pagesFolder, browser, starter));

    const opening = await openReview('review-1');

    expect(starter.startedFor).toEqual(['review-1']);
    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([createReviewLinkOf(app)]);
  });

  it('waits for the page it started when the wall clock jumps ahead', async () => {
    const app = await TestApp.start();
    const pagesFolder = createTempFolder();
    const starter = new TestPageStarter(pagesFolder, app);
    const openReview = createOpenReview(
      createDependencies(pagesFolder, new TestBrowser(), starter),
    );
    makeWallClockJump();

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'opened' });
  });

  it('opens nothing when the page it started never comes up', async () => {
    const pagesFolder = createTempFolder();
    const browser = new TestBrowser();
    const starter = new TestPageStarter(pagesFolder, null);
    const openReview = createOpenReview(createDependencies(pagesFolder, browser, starter));

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'no-page' });
    expect(browser.readLinks()).toEqual([]);
  });

  it('gives the link when no browser opens it', async () => {
    const app = await TestApp.start();
    const starter = new TestPageStarter(app.pagesFolder, null);
    const openReview = createOpenReview({
      ...createDependencies(app.pagesFolder, new TestBrowser(), starter),
      browserCommands: [MISSING_BROWSER],
    });

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'no-browser', link: createReviewLinkOf(app) });
  });
});
