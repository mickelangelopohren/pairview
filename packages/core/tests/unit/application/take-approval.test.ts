import { describe, expect, it } from 'vitest';
import { succeed } from '../../../src/index.js';
import { OTHER_SESSION, SESSION, STOPPED_AT } from '../../support/fixtures/listening-fixtures.js';
import { approved, expectSuccess } from '../../support/fixtures/review-fixtures.js';
import { appWithSentReview, sendNextRound } from '../../support/helpers/listening-app.js';

async function appListening() {
  const fixture = await appWithSentReview();
  await fixture.app.startListening({ reviewId: fixture.review.id, listener: SESSION });

  return fixture;
}

describe('takeApproval', () => {
  it('gives nothing until the review is approved', async () => {
    const { app } = await appListening();

    expect(await app.takeApproval(SESSION)).toEqual({ ok: true, value: null });
    expect(app.listenings.all).toMatchObject([{ stoppedAt: null }]);
  });

  it('gives the approval and stops the listening', async () => {
    const { app, review } = await appListening();
    await app.reviews.update(review.id, (current) => succeed(approved(current, 'Open the PR')));
    app.clock.setTime(STOPPED_AT);

    const approval = expectSuccess(await app.takeApproval(SESSION));

    expect(approval).toEqual({ message: 'Open the PR' });
    expect(app.listenings.all).toMatchObject([{ stoppedAt: STOPPED_AT }]);
    expect(await app.takeApproval(SESSION)).toEqual({ ok: false, error: 'not-listening' });
  });

  it('gives the approval to only one of two waiters', async () => {
    const { app, review } = await appListening();
    await app.reviews.update(review.id, (current) => succeed(approved(current)));

    const taken = await Promise.all([app.takeApproval(SESSION), app.takeApproval(SESSION)]);

    expect(taken.filter((result) => result.ok && result.value !== null)).toHaveLength(1);
  });

  it('waits for a round sent before the approval to be delivered', async () => {
    const { app, review } = await appListening();
    await sendNextRound(app, review.id);
    await app.reviews.update(review.id, (current) => succeed(approved(current)));

    const tooEarly = expectSuccess(await app.takeApproval(SESSION));
    const delivered = expectSuccess(await app.takeUndeliveredRound(SESSION));
    const approval = expectSuccess(await app.takeApproval(SESSION));

    expect(tooEarly).toBeNull();
    expect(delivered?.round.id).toBe('round-2');
    expect(approval).toEqual({ message: 'Open the PR' });
  });

  it('says when the session is not listening', async () => {
    const { app } = await appListening();

    expect(await app.takeApproval(OTHER_SESSION)).toEqual({ ok: false, error: 'not-listening' });
  });
});
