import { describe, expect, it } from 'vitest';
import {
  aReviewWithComment,
  EDITED_AT,
  expectSuccess,
} from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const REQUEST = { reviewId: 'review-1', commentId: 'comment-1', body: 'Rename t to cartTotal' };

async function appWithComment(): Promise<TestApp> {
  const app = new TestApp();
  await app.reviews.findOrCreate(aReviewWithComment(), aReviewWithComment);
  return app;
}

describe('editComment', () => {
  it('stores the new body and edit time', async () => {
    const app = await appWithComment();
    app.clock.setTime(EDITED_AT);

    const review = expectSuccess(await app.editComment(REQUEST));

    expect(review.openRound.comments).toMatchObject([
      { body: 'Rename t to cartTotal', updatedAt: EDITED_AT },
    ]);
    expect(app.reviews.all).toEqual([review]);
  });

  it('rejects an unknown comment', async () => {
    const app = await appWithComment();

    expect(await app.editComment({ ...REQUEST, commentId: 'unknown' })).toEqual({
      ok: false,
      error: 'comment-not-found',
    });
  });

  it('rejects an unknown review', async () => {
    expect(await new TestApp().editComment(REQUEST)).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
