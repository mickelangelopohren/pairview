import { describe, expect, it } from 'vitest';
import type { Review } from '../../../src/index.js';
import {
  aCommentInput,
  ENDED_AT,
  expectSuccess,
  TARGET,
} from '../../support/fixtures/review-fixtures.js';
import { SESSION } from '../../support/fixtures/listening-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

async function appWithOpenReview(): Promise<{ app: TestApp; review: Review }> {
  const app = new TestApp();
  const { review } = expectSuccess(await app.openReview(TARGET));

  return { app, review };
}

async function addUnsentComment(app: TestApp, review: Review): Promise<void> {
  await app.addComment({ ...aCommentInput(), reviewId: review.id, roundId: review.openRound.id });
}

describe('endReview', () => {
  it('ends and stores the review', async () => {
    const { app, review } = await appWithOpenReview();
    app.clock.setTime(ENDED_AT);

    const endedReview = expectSuccess(
      await app.endReview({ reviewId: review.id, allowUnsentComments: false }),
    );

    expect(endedReview).toMatchObject({ status: 'ended', endedAt: ENDED_AT });
    expect(app.reviews.all).toEqual([endedReview]);
  });

  it('leaves the review active when unsent comments need confirmation', async () => {
    const { app, review } = await appWithOpenReview();
    await addUnsentComment(app, review);

    const result = await app.endReview({ reviewId: review.id, allowUnsentComments: false });

    expect(result).toEqual({ ok: false, error: 'unsent-comments' });
    expect(app.reviews.all[0]?.status).toBe('active');
  });

  it('ends a review with unsent comments once the user confirms', async () => {
    const { app, review } = await appWithOpenReview();
    await addUnsentComment(app, review);

    const endedReview = expectSuccess(
      await app.endReview({ reviewId: review.id, allowUnsentComments: true }),
    );

    expect(endedReview.status).toBe('ended');
    expect(endedReview.openRound.comments).toHaveLength(1);
  });

  it('stops whoever listens to the review', async () => {
    const { app, review } = await appWithOpenReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });
    app.clock.setTime(ENDED_AT);

    await app.endReview({ reviewId: review.id, allowUnsentComments: false });

    expect(app.listenings.all).toMatchObject([{ stoppedAt: ENDED_AT }]);
  });

  it('keeps listening when the review did not end', async () => {
    const { app, review } = await appWithOpenReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });
    await addUnsentComment(app, review);

    await app.endReview({ reviewId: review.id, allowUnsentComments: false });

    expect(app.listenings.all).toMatchObject([{ stoppedAt: null }]);
  });

  it('rejects an unknown review', async () => {
    const result = await new TestApp().endReview({
      reviewId: 'unknown',
      allowUnsentComments: true,
    });

    expect(result).toEqual({ ok: false, error: 'review-not-found' });
  });
});
