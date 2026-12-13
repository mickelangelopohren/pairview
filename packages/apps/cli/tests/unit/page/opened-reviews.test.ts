import { describe, expect, it } from 'vitest';
import { OpenedReviews } from '../../../src/page/opened-reviews.js';

describe('OpenedReviews', () => {
  it('lists no review before one is opened', () => {
    expect(new OpenedReviews().list()).toEqual([]);
  });

  it('lists each opened review once', () => {
    const opened = new OpenedReviews();

    opened.add('review-1');
    opened.add('review-2');
    opened.add('review-1');

    expect(opened.list()).toEqual(['review-1', 'review-2']);
  });
});
