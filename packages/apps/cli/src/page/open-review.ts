import { setTimeout as sleep } from 'node:timers/promises';
import { findRunningPage } from './find-running-page.js';
import { openInBrowser, type BrowserCommand } from './open-in-browser.js';
import type { PageAddress, PageAddresses } from './page-addresses.js';
import { createReviewLink } from './review-link.js';

export type ReviewOpening =
  | { readonly outcome: 'opened' }
  | { readonly outcome: 'no-page' }
  | { readonly outcome: 'no-browser'; readonly link: string };

export type OpenReview = (reviewId: string) => Promise<ReviewOpening>;

export interface PageStartLimits {
  readonly startMs: number;
  readonly pollMs: number;
}

export interface OpenReviewDependencies {
  readonly pageAddresses: PageAddresses;
  readonly browserCommands: readonly BrowserCommand[];
  // Given the review, so the page knows it is shown before the browser opens it.
  readonly startPage: (reviewId: string) => void;
  readonly limits?: PageStartLimits;
}

const DEFAULT_LIMITS: PageStartLimits = Object.freeze({ startMs: 10_000, pollMs: 100 });

export function createOpenReview(dependencies: OpenReviewDependencies): OpenReview {
  return async (reviewId) => {
    const page = await findOrStartPage(dependencies, reviewId);

    if (page === null) return { outcome: 'no-page' };

    const link = createReviewLink(page, reviewId);
    const opened = await openInBrowser(link, dependencies.browserCommands);

    return opened ? { outcome: 'opened' } : { outcome: 'no-browser', link };
  };
}

async function findOrStartPage(
  { pageAddresses, startPage, limits = DEFAULT_LIMITS }: OpenReviewDependencies,
  reviewId: string,
): Promise<PageAddress | null> {
  const running = await findRunningPage(pageAddresses);

  if (running !== null) return running;

  startPage(reviewId);

  return waitForPage(pageAddresses, limits);
}

async function waitForPage(
  pageAddresses: PageAddresses,
  { startMs, pollMs }: PageStartLimits,
): Promise<PageAddress | null> {
  // Not Date.now(): the system can move the wall clock meanwhile.
  const deadline = performance.now() + startMs;

  while (performance.now() < deadline) {
    await sleep(pollMs);

    const page = await findRunningPage(pageAddresses);

    if (page !== null) return page;
  }

  return null;
}
