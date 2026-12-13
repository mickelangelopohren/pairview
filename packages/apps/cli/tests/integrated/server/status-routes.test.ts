import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

// Checks too rarely to stop the page while a test runs.
const STARTED_FOR_REVIEWS = Object.freeze({
  untilReviewsEnd: { checkMs: 60_000, graceMs: 60_000 },
});

describe('status route', () => {
  it('is not closing when the user started Pairview, even with no review', async () => {
    const app = await TestApp.start();

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is not closing while a review is active', async () => {
    const app = await TestApp.start(STARTED_FOR_REVIEWS);
    await app.openReview();

    expect(await app.callOk('GET', '/status')).toEqual({ closing: false });
  });

  it('is closing once no review is active, when started for reviews', async () => {
    const app = await TestApp.start(STARTED_FOR_REVIEWS);
    const { review } = await app.openReview();
    await app.callOk('POST', `/reviews/${review.id}/end`, { allowUnsentComments: true });

    expect(await app.callOk('GET', '/status')).toEqual({ closing: true });
  });

  it('needs the session token', async () => {
    const app = await TestApp.start();

    const response = await fetch(`${app.origin}/api/status`);

    expect(response.status).toBe(401);
  });
});
