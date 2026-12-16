import { describe, expect, it } from 'vitest';
import { succeed } from '../../../src/index.js';
import { AGENT_PID, OTHER_SESSION, SESSION } from '../../support/fixtures/listening-fixtures.js';
import { approved, ended, expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { appWithSentReview, sendNextRound } from '../../support/helpers/listening-app.js';

async function appListening() {
  const fixture = await appWithSentReview();
  await fixture.app.startListening({ reviewId: fixture.review.id, listener: SESSION });

  return fixture;
}

describe('takeUndeliveredRound', () => {
  it('gives nothing until a round is sent', async () => {
    const { app } = await appListening();

    expect(await app.takeUndeliveredRound(SESSION)).toEqual({ ok: true, value: null });
  });

  it('gives a round sent while the session listens, once', async () => {
    const { app, review } = await appListening();
    await sendNextRound(app, review.id);

    const taken = expectSuccess(await app.takeUndeliveredRound(SESSION));
    const again = expectSuccess(await app.takeUndeliveredRound(SESSION));

    expect(taken).toMatchObject({ reviewId: 'review-1', round: { id: 'round-2' } });
    expect(again).toBeNull();
  });

  it('gives a round sent while nobody listened to the session that reconnects', async () => {
    const { app, review } = await appListening();
    await app.stopListening(SESSION);
    await sendNextRound(app, review.id);
    await app.startListening({ reviewId: review.id, listener: OTHER_SESSION });

    const taken = expectSuccess(await app.takeUndeliveredRound(OTHER_SESSION));

    expect(taken?.round.id).toBe('round-2');
  });

  it('finds the session by the pid of its agent after its id changed', async () => {
    const { app, review } = await appListening();
    await app.recordAgentPid({ ...SESSION, agentPid: AGENT_PID });
    await sendNextRound(app, review.id);

    const taken = expectSuccess(
      await app.takeUndeliveredRound({ sessionId: 'session-after-clear', agentPid: AGENT_PID }),
    );

    expect(taken?.round.id).toBe('round-2');
  });

  it('says when the session is not listening', async () => {
    const { app } = await appListening();

    expect(await app.takeUndeliveredRound(OTHER_SESSION)).toEqual({
      ok: false,
      error: 'not-listening',
    });
  });

  it('still gives a round sent before the review was approved', async () => {
    const { app, review } = await appListening();
    await sendNextRound(app, review.id);
    await app.reviews.update(review.id, (current) => succeed(approved(current)));

    const taken = expectSuccess(await app.takeUndeliveredRound(SESSION));

    expect(taken?.round.id).toBe('round-2');
  });

  it('says when the review has ended', async () => {
    const { app, review } = await appListening();
    await app.reviews.update(review.id, (current) => succeed(ended(current)));

    expect(await app.takeUndeliveredRound(SESSION)).toEqual({
      ok: false,
      error: 'review-ended',
    });
  });
});
