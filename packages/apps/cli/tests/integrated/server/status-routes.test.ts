import { describe, expect, it } from 'vitest';
import { TestApp, type TestAppOptions } from '../../support/helpers/test-app.js';

// Checks too rarely to stop the page while a test runs.
const SLOW_LIMITS = Object.freeze({ checkMs: 60_000, graceMs: 60_000 });

function startedFor(reviewId: string): TestAppOptions {
  return { startedForReview: { reviewId, limits: SLOW_LIMITS } };
}

async function endReview(app: TestApp, reviewId: string): Promise<void> {
  await app.callOk('POST', `/reviews/${reviewId}/end`, { allowUnsentComments: true });
}

describe('status route', () => {
  it('is not closing when the user started Pairview, even with no review', async () => {
    const app = await TestApp.start();

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is not closing while the review it was started for is active', async () => {
    const agentSide = await TestApp.start();
    const reviewId = await agentSide.storeReviewAsAgent();
    const { databasePath } = agentSide;
    const app = await TestApp.start({ ...startedFor(reviewId), databasePath });

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is not closing while a review it opened is active', async () => {
    const app = await TestApp.start(startedFor('review-0'));

    await app.openReview();

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is closing once the review it opened has ended', async () => {
    const app = await TestApp.start(startedFor('review-0'));
    const { review } = await app.openReview();

    await endReview(app, review.id);

    expect(await app.callOk('GET', '/status')).toEqual({ closing: true });
  });

  it('is not closing while another review it opened is active', async () => {
    const app = await TestApp.start(startedFor('review-0'));
    const linkedId = await app.storeReviewAsAgent();
    await app.callOk('GET', `/reviews/${linkedId}/target`);
    const { review } = await app.openReview();

    await endReview(app, review.id);

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is closing even while a review it never opened is active', async () => {
    const app = await TestApp.start(startedFor('review-0'));
    await app.storeReviewAsAgent();
    const { review } = await app.openReview();

    await endReview(app, review.id);

    expect(await app.callOk('GET', '/status')).toEqual({ closing: true });
  });

  it('needs the session token', async () => {
    const app = await TestApp.start();

    const response = await fetch(`${app.origin}/api/status`);

    expect(response.status).toBe(401);
  });
});
