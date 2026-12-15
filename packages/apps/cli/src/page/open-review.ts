import { setTimeout as sleep } from 'node:timers/promises';
import type { AddressFile, PageAddress } from './address-file.js';
import { findRunningPage } from './find-running-page.js';
import { openInBrowser, type BrowserCommand } from './open-in-browser.js';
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
  readonly addressFile: AddressFile;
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
  { addressFile, startPage, limits = DEFAULT_LIMITS }: OpenReviewDependencies,
  reviewId: string,
): Promise<PageAddress | null> {
  const running = await findRunningPage(addressFile);

  if (running !== null) return running;

  startPage(reviewId);

  return waitForPage(addressFile, limits);
}

async function waitForPage(
  addressFile: AddressFile,
  { startMs, pollMs }: PageStartLimits,
): Promise<PageAddress | null> {
  // Not Date.now(): the system can move the wall clock meanwhile.
  const deadline = performance.now() + startMs;

  while (performance.now() < deadline) {
    await sleep(pollMs);

    const page = await findRunningPage(addressFile);

    if (page !== null) return page;
  }

  return null;
}
