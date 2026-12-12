import { describe, expect, it } from 'vitest';
import { OTHER_SESSION, SESSION, STOPPED_AT } from '../../support/fixtures/listening-fixtures.js';
import { expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { appWithSentReview } from '../../support/helpers/listening-app.js';

describe('stopListening', () => {
  it('stops the listening of the session', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });
    app.clock.setTime(STOPPED_AT);

    const listening = expectSuccess(await app.stopListening(SESSION));

    expect(listening.stoppedAt).toBe(STOPPED_AT);
    expect(app.listenings.all).toEqual([listening]);
  });

  it('leaves alone a session that took the review over', async () => {
    const { app, review } = await appWithSentReview();
    await app.startListening({ reviewId: review.id, listener: SESSION });
    await app.startListening({ reviewId: review.id, listener: OTHER_SESSION });

    const result = await app.stopListening(SESSION);

    expect(result).toEqual({ ok: false, error: 'not-listening' });
    expect(app.listenings.all).toMatchObject([{ sessionId: 'session-2', stoppedAt: null }]);
  });
});
