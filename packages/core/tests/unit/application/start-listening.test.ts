import { describe, expect, it } from 'vitest';
import { succeed } from '../../../src/index.js';
import {
  LISTENED_AT,
  OTHER_SESSION,
  SESSION,
  STOPPED_AT,
} from '../../support/fixtures/listening-fixtures.js';
import { aReview, ended, expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { appWithSentReview } from '../../support/helpers/listening-app.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('startListening', () => {
  it('lets the session listen to the review, from the rounds sent next', async () => {
    const { app, review } = await appWithSentReview();
    app.clock.setTime(LISTENED_AT);

    const listening = expectSuccess(
      await app.startListening({ reviewId: review.id, listener: SESSION }),
    );

    expect(listening).toMatchObject({
      sessionId: 'session-1',
      startedAt: LISTENED_AT,
      deliveredRoundIds: ['round-1'],
    });
    expect(app.listenings.all).toEqual([listening]);
  });

  it('hands the review over to a new session', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });

    await app.startListening({ reviewId: review.id, listener: OTHER_SESSION });

    expect(app.listenings.all).toMatchObject([{ sessionId: 'session-2', stoppedAt: null }]);
  });

  it('stops the review the session listened to before', async () => {
    const { app, review } = await appWithSentReview();
    const other = await app.reviews.findOrCreate({ ...review, headRef: 'feature/pay' }, () => ({
      ...aReview(),
      id: 'review-2',
      headRef: 'feature/pay',
    }));
    await app.startListening({ reviewId: review.id, listener: SESSION });
    app.clock.setTime(STOPPED_AT);

    await app.startListening({ reviewId: other.id, listener: SESSION });

    expect(app.listenings.all).toMatchObject([
      { reviewId: 'review-1', stoppedAt: STOPPED_AT },
      { reviewId: 'review-2', stoppedAt: null },
    ]);
  });

  it('refuses an ended review', async () => {
    const { app, review } = await appWithSentReview();
    await app.reviews.update(review.id, (current) => succeed(ended(current)));

    const result = await app.startListening({ reviewId: review.id, listener: SESSION });

    expect(result).toEqual({ ok: false, error: 'review-ended' });
    expect(app.listenings.all).toEqual([]);
  });

  it('refuses an unknown review', async () => {
    const result = await new TestApp().startListening({ reviewId: 'unknown', listener: SESSION });

    expect(result).toEqual({ ok: false, error: 'review-not-found' });
  });
});
