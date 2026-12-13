import { describe, expect, it } from 'vitest';
import { expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('hasActiveReview', () => {
  it('finds none among no reviews', async () => {
    const app = new TestApp();
    await app.openReview(TARGET);

    expect(await app.hasActiveReview([])).toBe(false);
  });

  it('finds the review being done', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));

    expect(await app.hasActiveReview([review.id])).toBe(true);
  });

  it('finds none once the given reviews have ended', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));

    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.hasActiveReview([review.id])).toBe(false);
  });

  it('finds a given review still being done after another has ended', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    const blog = expectSuccess(await app.openReview({ ...TARGET, repoPath: '/projects/blog' }));

    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.hasActiveReview([review.id, blog.review.id])).toBe(true);
  });

  it('ignores active reviews it was not given', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    await app.openReview({ ...TARGET, repoPath: '/projects/blog' });

    await app.endReview({ reviewId: review.id, allowUnsentComments: true });

    expect(await app.hasActiveReview([review.id])).toBe(false);
  });

  it('finds none for a review that does not exist', async () => {
    const app = new TestApp();

    expect(await app.hasActiveReview(['missing'])).toBe(false);
  });
});
