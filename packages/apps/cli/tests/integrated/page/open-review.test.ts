import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddressFile } from '../../../src/page/address-file.js';
import { createOpenReview, type OpenReviewDependencies } from '../../../src/page/open-review.js';
import { MISSING_BROWSER, TestBrowser } from '../../support/helpers/test-browser.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const OTHER_PROCESS = 3001;
const QUICK_LIMITS = Object.freeze({ startMs: 300, pollMs: 10 });
const HOUR_MS = 3_600_000;

function readsAddressAt(path: string): AddressFile {
  return new AddressFile(path, OTHER_PROCESS);
}

function createReviewLinkOf(app: TestApp): string {
  return `${app.origin}/#token=${app.token}&review=review-1`;
}

// Stands in for starting the page: notes the review of each start and, when given a page, writes
// its address.
class TestPageStarter {
  readonly startedFor: string[] = [];

  constructor(
    private readonly addressPath: string,
    private readonly page: TestApp | null,
  ) {}

  readonly startPage = (reviewId: string): void => {
    this.startedFor.push(reviewId);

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

// Each reading of the wall clock is an hour later than the one before.
function makeWallClockJump(): void {
  let now = Date.now();

  vi.spyOn(Date, 'now').mockImplementation(() => {
    now += HOUR_MS;

    return now;
  });
}

describe('openReview', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

    expect(starter.startedFor).toEqual([]);
  });

  it('starts the page for the review when none is running, then opens it there', async () => {
    const app = await TestApp.start();
    const addressPath = join(createTempFolder(), 'address.json');
    const browser = new TestBrowser();
    const starter = new TestPageStarter(addressPath, app);
    const openReview = createOpenReview(createDependencies(addressPath, browser, starter));

    const opening = await openReview('review-1');

    expect(starter.startedFor).toEqual(['review-1']);
    expect(opening).toEqual({ outcome: 'opened' });
    expect(browser.readLinks()).toEqual([createReviewLinkOf(app)]);
  });

  it('waits for the page it started when the wall clock jumps ahead', async () => {
    const app = await TestApp.start();
    const addressPath = join(createTempFolder(), 'address.json');
    const starter = new TestPageStarter(addressPath, app);
    const openReview = createOpenReview(
      createDependencies(addressPath, new TestBrowser(), starter),
    );
    makeWallClockJump();

    const opening = await openReview('review-1');

    expect(opening).toEqual({ outcome: 'opened' });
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
