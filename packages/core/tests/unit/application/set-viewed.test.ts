import { describe, expect, it } from 'vitest';
import { expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const PATH = 'src/cart.ts';

describe('setViewed', () => {
  it('stores the content the developer viewed', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));

    const updated = expectSuccess(
      await app.setViewed({
        reviewId: review.id,
        path: PATH,
        viewed: true,
        contentHash: 'hash-1',
      }),
    );

    expect(updated.viewedFiles).toEqual([{ path: PATH, viewedContentHash: 'hash-1' }]);
    expect(app.reviews.all).toEqual([updated]);
  });

  it('removes the viewed mark', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    const file = { reviewId: review.id, path: PATH };
    await app.setViewed({ ...file, viewed: true, contentHash: 'hash-1' });

    const updated = expectSuccess(await app.setViewed({ ...file, viewed: false }));

    expect(updated.viewedFiles).toEqual([]);
  });

  it('rejects a review that has ended', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    const result = await app.setViewed({ reviewId: review.id, path: PATH, viewed: false });

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });

  it('rejects an unknown review', async () => {
    expect(
      await new TestApp().setViewed({ reviewId: 'unknown', path: PATH, viewed: false }),
    ).toEqual({ ok: false, error: 'review-not-found' });
  });
});
