import type { LoadedReviewResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

async function addComment(app: TestApp, opened: LoadedReviewResponse): Promise<string> {
  const review = await app.comment(opened, 'Use a constant');
  const [comment] = review.openRound.comments;

  return `/reviews/${review.id}/comments/${comment?.id ?? ''}`;
}

describe('comment routes', () => {
  it('adds, edits and deletes a comment', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const path = await addComment(app, opened);

    const edited = await app.callOk('PATCH', path, { body: 'Name it' });
    expect(edited).toMatchObject({ openRound: { comments: [{ body: 'Name it' }] } });

    const deleted = await app.callOk('DELETE', path);
    expect(deleted).toMatchObject({ openRound: { comments: [] } });
  });

  it('sends a comment on a whole file to the agent, also for a file with no text', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const { review } = opened;
    const comment = { path: 'logo.png', wholeFile: true, body: 'Too dark' };

    const commented = await app.callOk('POST', `/reviews/${review.id}/comments`, {
      ...comment,
      roundId: review.openRound.id,
    });
    await app.send(opened);
    const exported = await app.call('GET', `/reviews/${review.id}/export`);

    expect(commented).toMatchObject({ openRound: { comments: [comment] } });
    expect(JSON.stringify(exported.body)).toContain('Whole file');
    expect(JSON.stringify(exported.body)).toContain('Too dark');
  });

  it('refuses to change a comment that was sent', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const path = await addComment(app, opened);
    await app.send(opened);

    const response = await app.call('DELETE', path);

    expect(response).toMatchObject({ status: 409, body: { code: 'round-already-sent' } });
  });

  it('refuses a blank comment', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const path = await addComment(app, opened);

    const response = await app.call('PATCH', path, { body: ' ' });

    expect(response).toMatchObject({ status: 400, body: { code: 'blank-comment' } });
  });
});
