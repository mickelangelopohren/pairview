import { describe, expect, it } from 'vitest';
import { expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('hasActiveReview', () => {
  it('finds none when no review was started', async () => {
    const app = new TestApp();

    expect(await app.hasActiveReview()).toBe(false);
  });

  it('finds the review being done', async () => {
    const app = new TestApp();
    await app.openReview(TARGET);

    expect(await app.hasActiveReview()).toBe(true);
  });

  it('finds none once every review has ended', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));

    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.hasActiveReview()).toBe(false);
  });

  it('finds the review of another project still being done', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    await app.openReview({ ...TARGET, repoPath: '/projects/blog' });

    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.hasActiveReview()).toBe(true);
  });
});
