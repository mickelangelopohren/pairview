import type { AddressFile } from './address-file.js';
import { findRunningPage } from './find-running-page.js';
import { openInBrowser, type BrowserCommand } from './open-in-browser.js';
import { createReviewLink } from './review-link.js';

export type ReviewOpening =
  | { readonly outcome: 'opened' }
  | { readonly outcome: 'no-page' }
  | { readonly outcome: 'no-browser'; readonly link: string };

export type OpenReview = (reviewId: string) => Promise<ReviewOpening>;

export function createOpenReview(
  addressFile: AddressFile,
  browserCommands: readonly BrowserCommand[],
): OpenReview {
  return async (reviewId) => {
    const page = await findRunningPage(addressFile);

    if (page === null) return { outcome: 'no-page' };

    const link = createReviewLink(page, reviewId);
    const opened = await openInBrowser(link, browserCommands);

    return opened ? { outcome: 'opened' } : { outcome: 'no-browser', link };
  };
}
