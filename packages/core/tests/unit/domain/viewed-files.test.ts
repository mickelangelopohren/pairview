import { describe, expect, it } from 'vitest';
import { isViewed, markViewed, unmarkViewed } from '../../../src/domain/viewed-files.js';
import { aReview, sent } from '../../support/fixtures/review-fixtures.js';

const PATH = 'src/cart.ts';

describe('viewed files', () => {
  it('are not viewed at first', () => {
    expect(isViewed(aReview(), PATH, 'hash-1')).toBe(false);
  });

  it('are viewed once marked', () => {
    expect(isViewed(markViewed(aReview(), PATH, 'hash-1'), PATH, 'hash-1')).toBe(true);
  });

  it('stop being viewed when their content changes', () => {
    expect(isViewed(markViewed(aReview(), PATH, 'hash-1'), PATH, 'hash-2')).toBe(false);
  });

  it('can be unmarked without affecting other files', () => {
    const marked = markViewed(markViewed(aReview(), PATH, 'hash-1'), 'src/user.ts', 'hash-2');
    const review = unmarkViewed(marked, PATH);

    expect(isViewed(review, PATH, 'hash-1')).toBe(false);
    expect(isViewed(review, 'src/user.ts', 'hash-2')).toBe(true);
  });

  it('are stored once, with the latest content, when marked again', () => {
    const review = markViewed(markViewed(aReview(), PATH, 'hash-1'), PATH, 'hash-2');

    expect(review.viewedFiles).toEqual([{ path: PATH, viewedContentHash: 'hash-2' }]);
  });

  it('can be viewed as deleted, until they come back', () => {
    const review = markViewed(aReview(), PATH, null);

    expect(isViewed(review, PATH, null)).toBe(true);
    expect(isViewed(review, PATH, 'hash-1')).toBe(false);
  });

  it('do not count as viewed when deleted but never marked', () => {
    expect(isViewed(aReview(), PATH, null)).toBe(false);
  });

  it('stay viewed after sending the review', () => {
    expect(isViewed(sent(markViewed(aReview(), PATH, 'hash-1')), PATH, 'hash-1')).toBe(true);
  });
});
