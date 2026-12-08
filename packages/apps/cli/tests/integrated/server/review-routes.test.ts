import type { LoadedReviewResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('review routes', () => {
  it('opens a review without sending the file contents', async () => {
    const app = await TestApp.start();

    const { review, snapshot } = await app.openReview();

    expect(review).toMatchObject({ baseRef: 'main', headRef: 'feature' });
    expect(Object.keys(snapshot)).toEqual(['id', 'takenAt']);
  });

  it('resumes the review of the same branches', async () => {
    const app = await TestApp.start();

    const first = await app.openReview();
    const second = await app.openReview();

    expect(second.review).toEqual(first.review);
  });

  it('shows only the changes made after the last round was sent', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    await app.send(opened);
    app.project.write('total.ts', 'total\n');

    const path = `/reviews/${opened.review.id}/refresh`;
    const refreshed = await app.callOk<LoadedReviewResponse>('POST', path);

    const files = await app.listFiles(refreshed);
    expect(files.map((file) => file.path)).toEqual(['total.ts']);
  });

  it('exports the comments of the last sent round', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    await app.comment(opened, 'Use a constant');
    await app.send(opened);

    const exported = await app.callOk('GET', `/reviews/${opened.review.id}/export`);

    const markdown = expect.stringContaining('Use a constant') as string;
    expect(exported).toEqual({ markdown });
  });

  it('exports the chosen round', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const roundId = opened.review.openRound.id;

    const response = await app.call(
      'GET',
      `/reviews/${opened.review.id}/export?roundId=${roundId}`,
    );

    expect(response).toMatchObject({ status: 409, body: { code: 'round-not-sent' } });
  });

  it('refuses to send the same round twice', async () => {
    const app = await TestApp.start();
    const { review, snapshot } = await app.openReview();
    const round = { roundId: review.openRound.id, snapshotId: snapshot.id };
    await app.callOk('POST', `/reviews/${review.id}/send`, round);

    const response = await app.call('POST', `/reviews/${review.id}/send`, round);

    expect(response).toMatchObject({ status: 409, body: { code: 'round-already-sent' } });
  });

  it('refuses a branch that does not exist', async () => {
    const app = await TestApp.start();
    const repoId = await app.findRepoId();
    const target = { repoId, baseRef: 'missing', headRef: 'feature' };

    const response = await app.call('POST', '/reviews', target);

    expect(response).toMatchObject({ status: 404, body: { code: 'base-ref-not-found' } });
  });
});
