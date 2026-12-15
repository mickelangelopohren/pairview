import { describe, expect, it } from 'vitest';
import { SESSION } from '../../support/fixtures/listening-fixtures.js';
import { ENDED_AT, expectSuccess, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const APPROVAL = { message: 'Open the PR', allowUnsentComments: false };

describe('approveReview', () => {
  it('approves and stores the review', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    app.clock.setTime(ENDED_AT);

    const result = await app.approveReview({ ...APPROVAL, reviewId: review.id });

    const approvedReview = expectSuccess(result);
    expect(approvedReview).toMatchObject({
      status: 'ended',
      endedAt: ENDED_AT,
      approval: { message: 'Open the PR' },
    });
    expect(app.reviews.all).toEqual([approvedReview]);
  });

  it('keeps the agent session listening, since it has not heard of the approval yet', async () => {
    const app = new TestApp();
    const { review } = expectSuccess(await app.openReview(TARGET));
    await app.startListening({ reviewId: review.id, listener: SESSION });

    await app.approveReview({ ...APPROVAL, reviewId: review.id });

    expect(app.listenings.all).toMatchObject([{ stoppedAt: null }]);
  });

  it('rejects an unknown review', async () => {
    const result = await new TestApp().approveReview({ ...APPROVAL, reviewId: 'unknown' });

    expect(result).toEqual({ ok: false, error: 'review-not-found' });
  });
});
