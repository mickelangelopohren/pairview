import { describe, expect, it } from 'vitest';
import { aReviewWithComment, expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const REQUEST = { reviewId: 'review-1', commentId: 'comment-1' };

describe('deleteComment', () => {
  it('removes the stored comment', async () => {
    const app = new TestApp();
    await app.reviews.findOrCreate(aReviewWithComment(), aReviewWithComment);

    const review = expectSuccess(await app.deleteComment(REQUEST));

    expect(review.openRound.comments).toEqual([]);
    expect(app.reviews.all).toEqual([review]);
  });

  it('rejects an unknown review', async () => {
    expect(await new TestApp().deleteComment(REQUEST)).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
