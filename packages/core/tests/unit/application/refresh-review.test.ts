import { describe, expect, it } from 'vitest';
import { aCommentInput, expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { LATER_CHANGES } from '../../support/fixtures/snapshot-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('refreshReview', () => {
  it('snapshots the current files of the same target', async () => {
    const app = new TestApp();
    const opened = expectSuccess(await app.openReview(TARGET));
    app.git.willReturn(LATER_CHANGES);

    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    expect(app.git.comparedTargets).toEqual([TARGET, TARGET]);
    expect(refreshed.snapshot).toMatchObject(LATER_CHANGES);
    expect(refreshed.snapshot.id).not.toBe(opened.snapshot.id);
  });

  it('keeps comments and viewed files', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    const file = { reviewId: review.id, path: 'src/cart.ts' };
    await app.addComment({ ...aCommentInput(), ...file, roundId: review.openRound.id });
    await app.setViewed({ ...file, viewed: true, contentHash: 'hash-1' });

    const refreshed = expectSuccess(await app.refreshReview(review.id));

    expect(refreshed.review.openRound.comments).toHaveLength(1);
    expect(refreshed.review.viewedFiles).toHaveLength(1);
  });

  it('takes no snapshot of a review that has ended', async () => {
    const app = new TestApp();
    const { review, snapshot } = expectSuccess(await app.openReview(TARGET));
    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.refreshReview(review.id)).toEqual({ ok: false, error: 'review-ended' });
    expect(app.snapshots.all).toEqual([snapshot]);
  });

  it('rejects an unknown review', async () => {
    expect(await new TestApp().refreshReview('unknown')).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });

  it('takes no snapshot when the branches can no longer be compared', async () => {
    const app = new TestApp();
    const { review, snapshot } = expectSuccess(await app.openReview(TARGET));
    app.git.willFailWith('head-ref-not-found');

    expect(await app.refreshReview(review.id)).toEqual({ ok: false, error: 'head-ref-not-found' });
    expect(app.snapshots.all).toEqual([snapshot]);
  });
});
