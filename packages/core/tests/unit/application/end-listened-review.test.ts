import { describe, expect, it } from 'vitest';
import type { Review } from '../../../src/index.js';
import { OTHER_SESSION, SESSION } from '../../support/fixtures/listening-fixtures.js';
import {
  aCommentInput,
  ENDED_AT,
  expectSuccess,
  TARGET,
} from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const SESSION_REQUEST = Object.freeze({ ...TARGET, listener: SESSION });

async function appWithReviewSession(): Promise<{ app: TestApp; review: Review }> {
  const app = new TestApp();
  const { review } = expectSuccess(await app.startReviewSession(SESSION_REQUEST));

  return { app, review };
}

describe('endListenedReview', () => {
  it('ends the review the session listens to, and stops listening', async () => {
    const { app } = await appWithReviewSession();
    app.clock.setTime(ENDED_AT);

    const ended = expectSuccess(
      await app.endListenedReview({ listener: SESSION, allowUnsentComments: false }),
    );

    expect(ended).toMatchObject({ status: 'ended', endedAt: ENDED_AT });
    expect(app.listenings.all[0]?.stoppedAt).toEqual(ENDED_AT);
  });

  it('fails when the session listens to no review', async () => {
    const { app } = await appWithReviewSession();

    const result = await app.endListenedReview({
      listener: OTHER_SESSION,
      allowUnsentComments: true,
    });

    expect(result).toEqual({ ok: false, error: 'not-listening' });
    expect(app.reviews.all[0]?.status).toBe('active');
  });

  it('asks for confirmation when the review has unsent comments', async () => {
    const { app, review } = await appWithReviewSession();
    await app.addComment({ ...aCommentInput(), reviewId: review.id, roundId: review.openRound.id });

    const result = await app.endListenedReview({ listener: SESSION, allowUnsentComments: false });

    expect(result).toEqual({ ok: false, error: 'unsent-comments' });
  });
});
