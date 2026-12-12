import { describe, expect, it } from 'vitest';
import {
  EDITED_AT,
  expectSuccess,
  STARTED_AT,
  TARGET,
} from '../../support/fixtures/review-fixtures.js';
import { FIRST_CHANGES } from '../../support/fixtures/snapshot-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('openReview', () => {
  it('starts and stores a review of the target', async () => {
    const app = new TestApp();

    const { review } = expectSuccess(await app.openReview(TARGET));

    expect(review).toMatchObject({ ...TARGET, createdAt: STARTED_AT, openRound: { number: 1 } });
    expect(app.reviews.all).toEqual([review]);
  });

  it('snapshots the files shown to the developer', async () => {
    const app = new TestApp();
    app.git.willReturn(FIRST_CHANGES);

    const { review, snapshot } = expectSuccess(await app.openReview(TARGET));

    expect(app.git.comparedTargets).toEqual([TARGET]);
    expect(snapshot).toMatchObject({
      ...FIRST_CHANGES,
      reviewId: review.id,
      takenAt: STARTED_AT,
    });
    expect(app.snapshots.all).toEqual([snapshot]);
  });

  it('resumes the review when the same target is opened again', async () => {
    const app = new TestApp();
    const first = expectSuccess(await app.openReview(TARGET));
    app.clock.setTime(EDITED_AT);

    const second = expectSuccess(await app.openReview(TARGET));

    expect(second.review).toEqual(first.review);
    expect(app.reviews.all).toHaveLength(1);
  });

  it('starts a new review when the review of the same target has ended', async () => {
    const app = new TestApp();
    const first = expectSuccess(await app.openReview(TARGET));
    await app.endReview({ reviewId: first.review.id, allowUnsentComments: true });

    const second = expectSuccess(await app.openReview(TARGET));

    expect(second.review.id).not.toBe(first.review.id);
    expect(second.review).toMatchObject({ status: 'active', openRound: { number: 1 } });
    expect(app.reviews.all.map(({ status }) => status)).toEqual(['ended', 'active']);
  });

  it.each([{ repoPath: '/projects/blog' }, { baseRef: 'origin/main' }, { headRef: 'fix/tax' }])(
    'starts another review when the target differs by %j',
    async (difference) => {
      const app = new TestApp();
      const first = expectSuccess(await app.openReview(TARGET));

      const second = expectSuccess(await app.openReview({ ...TARGET, ...difference }));

      expect(second.review.id).not.toBe(first.review.id);
    },
  );

  it('stores nothing when the branches cannot be compared', async () => {
    const app = new TestApp();
    app.git.willFailWith('base-ref-not-found');

    expect(await app.openReview(TARGET)).toEqual({ ok: false, error: 'base-ref-not-found' });
    expect(app.reviews.all).toEqual([]);
    expect(app.snapshots.all).toEqual([]);
  });
});
