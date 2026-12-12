import { describe, expect, it } from 'vitest';
import { expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('findReview', () => {
  it('finds a review by its id', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));

    expect(await app.findReview(review.id)).toEqual({ ok: true, value: review });
  });

  it('fails when no review has the id', async () => {
    expect(await new TestApp().findReview('missing')).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
