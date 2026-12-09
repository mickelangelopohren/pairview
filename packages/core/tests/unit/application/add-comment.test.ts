import { describe, expect, it } from 'vitest';
import type { AddCommentRequest } from '../../../src/index.js';
import { COMMENTED_AT, expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const COMMENT: Omit<AddCommentRequest, 'reviewId' | 'roundId'> = {
  path: 'src/cart.ts',
  side: 'new',
  line: 12,
  codeLines: ['const t = sum(items);'],
  body: 'Rename t to total',
};

describe('addComment', () => {
  it('stores the comment in the open round', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    app.clock.setTime(COMMENTED_AT);

    const commented = expectSuccess(
      await app.addComment({ ...COMMENT, reviewId: review.id, roundId: review.openRound.id }),
    );

    expect(commented.openRound.comments).toMatchObject([{ ...COMMENT, createdAt: COMMENTED_AT }]);
    expect(app.reviews.all).toEqual([commented]);
  });

  it('gives each comment its own id', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    const request = { ...COMMENT, reviewId: review.id, roundId: review.openRound.id };

    await app.addComment(request);
    const { openRound } = expectSuccess(await app.addComment(request));

    expect(new Set(openRound.comments.map(({ id }) => id)).size).toBe(2);
  });

  it('stores nothing when the comment is invalid', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    const request = { ...COMMENT, reviewId: review.id, roundId: review.openRound.id, body: ' ' };

    expect(await app.addComment(request)).toEqual({ ok: false, error: 'blank-comment' });
    expect(app.reviews.all).toEqual([review]);
  });

  it('rejects an unknown review', async () => {
    const request = { ...COMMENT, reviewId: 'unknown', roundId: 'round-1' };

    expect(await new TestApp().addComment(request)).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
