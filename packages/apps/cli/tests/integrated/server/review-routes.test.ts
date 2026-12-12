import { createOpenReview } from '@pairview/core';
import { GitCli } from '@pairview/git-cli';
import type { LoadedReviewResponse, ReviewTargetResponse } from '@pairview/shared';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder, TestProject } from '../../support/helpers/test-project.js';

// What an agent's start_review does: the review is stored without the web app.
async function storeReviewOfProjectOutsideRoot(app: TestApp): Promise<string> {
  const project = new TestProject(createTempFolder(), 'blog');
  const storage = new SqliteStorage(app.databasePath);
  const openReview = createOpenReview({
    git: new GitCli(),
    reviews: storage.reviews,
    snapshots: storage.snapshots,
    clock: { now: () => new Date() },
    ids: { generate: () => randomUUID() },
  });
  const target = { repoPath: project.path, baseRef: 'main', headRef: 'feature' };
  const opened = await openReview(target);
  storage.close();

  if (!opened.ok) throw new Error(opened.error);

  return opened.value.review.id;
}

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

  it('gives what the web app needs to open a linked review', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();

    const target = await app.callOk('GET', `/reviews/${review.id}/target`);

    const repoId = await app.findRepoId();
    expect(target).toEqual({ repoId, projectName: 'shop', baseRef: 'main', headRef: 'feature' });
  });

  it('opens a linked review of a project outside the projects folder', async () => {
    const app = await TestApp.start();
    const reviewId = await storeReviewOfProjectOutsideRoot(app);

    const target = await app.callOk<ReviewTargetResponse>('GET', `/reviews/${reviewId}/target`);
    const { repoId, baseRef, headRef } = target;
    const opened = await app.callOk<LoadedReviewResponse>('POST', '/reviews', {
      repoId,
      baseRef,
      headRef,
    });

    expect(target.projectName).toBe('blog');
    expect(opened.review.id).toBe(reviewId);
  });

  it('refuses to link a review that does not exist', async () => {
    const app = await TestApp.start();

    const response = await app.call('GET', '/reviews/missing/target');

    expect(response).toMatchObject({ status: 404, body: { code: 'review-not-found' } });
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

  it('ends a review', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();

    const ended = await app.callOk('POST', `/reviews/${review.id}/end`, {
      allowUnsentComments: false,
    });

    expect(ended).toMatchObject({ id: review.id, status: 'ended' });
  });

  it('asks to confirm before ending a review with unsent comments', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    await app.comment(opened, 'Rename this');

    const response = await app.call('POST', `/reviews/${opened.review.id}/end`, {
      allowUnsentComments: false,
    });

    expect(response).toMatchObject({ status: 409, body: { code: 'unsent-comments' } });
  });

  it('ends a review with unsent comments once confirmed', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    await app.comment(opened, 'Rename this');

    const ended = await app.callOk('POST', `/reviews/${opened.review.id}/end`, {
      allowUnsentComments: true,
    });

    expect(ended).toMatchObject({ status: 'ended' });
  });

  it('refuses to change an ended review', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    await app.callOk('POST', `/reviews/${opened.review.id}/end`, { allowUnsentComments: false });

    const response = await app.call('POST', `/reviews/${opened.review.id}/end`, {
      allowUnsentComments: false,
    });

    expect(response).toMatchObject({ status: 409, body: { code: 'review-ended' } });
  });

  it('refuses to end a review that does not exist', async () => {
    const app = await TestApp.start();

    const response = await app.call('POST', '/reviews/missing/end', { allowUnsentComments: true });

    expect(response).toMatchObject({ status: 404, body: { code: 'review-not-found' } });
  });

  it('refuses to end a review without saying whether unsent comments are allowed', async () => {
    const app = await TestApp.start();
    const { review } = await app.openReview();

    const response = await app.call('POST', `/reviews/${review.id}/end`, {});

    expect(response).toMatchObject({ status: 400 });
  });

  it('refuses a branch that does not exist', async () => {
    const app = await TestApp.start();
    const repoId = await app.findRepoId();
    const target = { repoId, baseRef: 'missing', headRef: 'feature' };

    const response = await app.call('POST', '/reviews', target);

    expect(response).toMatchObject({ status: 404, body: { code: 'base-ref-not-found' } });
  });
});
