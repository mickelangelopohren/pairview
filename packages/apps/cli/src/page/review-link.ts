import type { PageAddress } from './address-file.js';

// The web app reads the part after the #, which browsers never send: #token=…&review=…
export function createReviewLink({ origin, token }: PageAddress, reviewId: string): string {
  const parts = new URLSearchParams({ token, review: reviewId });

  return `${origin}/#${parts.toString()}`;
}
