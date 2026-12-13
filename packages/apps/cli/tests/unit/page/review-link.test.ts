import { describe, expect, it } from 'vitest';
import { createReviewLink } from '../../../src/page/review-link.js';
import { readPageAddress } from '../../../web/page-address.js';

const PAGE = Object.freeze({ origin: 'http://127.0.0.1:4870', token: 'secret' });

describe('createReviewLink', () => {
  it('links to the review with the token after the #', () => {
    expect(createReviewLink(PAGE, 'review-1')).toBe(
      'http://127.0.0.1:4870/#token=secret&review=review-1',
    );
  });

  it('gives a link the web app reads back', () => {
    const { hash } = new URL(createReviewLink(PAGE, 'a&b=c'));

    expect(readPageAddress(hash)).toEqual({ token: 'secret', reviewId: 'a&b=c' });
  });
});
