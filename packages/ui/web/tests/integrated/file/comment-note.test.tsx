import type { ReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { CommentNote } from '../../../src/file/comment-note.js';
import { ReviewEndedContext } from '../../../src/review/review-ended-context.js';
import type { FileComment } from '../../../src/file/file-source.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import {
  createComment,
  createReview,
  createWholeFileComment,
} from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';

const SENT = Object.freeze({ roundNumber: 1, roundStatus: 'sent' } as const);

const refuse = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
const answerWithReview = (): Promise<ReviewResponse> => Promise.resolve(createReview());

function renderNote(
  comment: FileComment,
  client: ReviewClient = createFakeClient(),
  showsCode = false,
): Promise<SessionScreen> {
  return renderWithSession(client, () => <CommentNote comment={comment} showsCode={showsCode} />);
}

async function startEditing(client: ReviewClient): Promise<SessionScreen> {
  const rendered = await renderNote(createComment(), client);
  await rendered.screen.getByRole('button', { name: 'Edit' }).click();

  return rendered;
}

describe('CommentNote', () => {
  it('shows the comment and its line', async () => {
    const { screen } = await renderNote(createComment());

    await expect.element(screen.getByText('Line 2')).toBeVisible();
    await expect.element(screen.getByText('Why?')).toBeVisible();
  });

  it('shows every line of a comment on several lines', async () => {
    const comment = createComment({ codeLines: ['two', 'three', 'four'] });
    const { screen } = await renderNote(comment);

    await expect.element(screen.getByText('Lines 2 to 4')).toBeVisible();
  });

  it('says when the comment is on the whole file, which has no code to show', async () => {
    const { screen } = await renderNote(createWholeFileComment(), createFakeClient(), true);

    await expect.element(screen.getByText('Whole file')).toBeVisible();
    await expect.element(screen.getByText('Split this file')).toBeVisible();
    expect(screen.container.querySelector('pre')).toBeNull();
  });

  it('edits a comment on the whole file', async () => {
    const { screen } = await renderNote(createWholeFileComment());

    await screen.getByRole('button', { name: 'Edit' }).click();

    await expect.element(screen.getByText('Whole file')).toBeVisible();
    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Split this file');
  });

  it('says when the comment is on the old version', async () => {
    const { screen } = await renderNote(createComment({ side: 'old' }));

    await expect.element(screen.getByText('Line 2 of the old version')).toBeVisible();
  });

  it('says which round a sent comment was sent in', async () => {
    const { screen } = await renderNote(createComment(SENT));

    await expect.element(screen.getByText('Line 2 · Sent in round 1')).toBeVisible();
  });

  it('marks a comment whose code has changed since', async () => {
    const { screen } = await renderNote(createComment({ outdated: true }));

    await expect.element(screen.getByText('Outdated')).toBeVisible();
  });

  it('shows the commented code when asked', async () => {
    const comment = createComment({ codeLines: ['two', 'three'] });
    const { screen } = await renderNote(comment, createFakeClient(), true);

    await expect.element(screen.getByText('two three')).toBeVisible();
  });

  it('hides the commented code by default', async () => {
    const { screen } = await renderNote(createComment({ codeLines: ['two', 'three'] }));

    await expect.element(screen.getByText('two three')).not.toBeInTheDocument();
  });

  it('cannot change a sent comment', async () => {
    const { screen } = await renderNote(createComment(SENT));

    await expect.element(screen.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('cannot change a comment of an ended review', async () => {
    const { screen } = await renderWithSession(createFakeClient(), () => (
      <ReviewEndedContext value>
        <CommentNote comment={createComment()} />
      </ReviewEndedContext>
    ));

    await expect.element(screen.getByText('Why?')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('edits the comment', async () => {
    const editComment = vi.fn(answerWithReview);
    const { screen } = await startEditing(createFakeClient({ editComment }));
    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Why?');

    await screen.getByLabelText('Comment').fill('Why not?');
    await screen.getByRole('button', { name: 'Save' }).click();

    await expect.element(screen.getByLabelText('Comment')).not.toBeInTheDocument();
    expect(editComment).toHaveBeenCalledExactlyOnceWith('review-1', 'comment-1', 'Why not?');
  });

  it('keeps editing when the change is refused', async () => {
    const { screen, session } = await startEditing(createFakeClient({ editComment: refuse }));

    await screen.getByLabelText('Comment').fill('Why not?');
    await screen.getByRole('button', { name: 'Save' }).click();

    await expect.poll(() => session.getState().error).toBe('Refused.');
    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Why not?');
  });

  it('stops editing without saving', async () => {
    const editComment = vi.fn(answerWithReview);
    const { screen } = await startEditing(createFakeClient({ editComment }));
    await screen.getByLabelText('Comment').fill('Why not?');

    await screen.getByRole('button', { name: 'Cancel' }).click();

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(editComment).not.toHaveBeenCalled();
  });

  it('deletes the comment', async () => {
    const deleteComment = vi.fn(answerWithReview);
    const { screen } = await renderNote(createComment(), createFakeClient({ deleteComment }));

    await screen.getByRole('button', { name: 'Delete' }).click();

    expect(deleteComment).toHaveBeenCalledExactlyOnceWith('review-1', 'comment-1');
  });

  it('says why the comment could not be deleted', async () => {
    const client = createFakeClient({ deleteComment: refuse });
    const { screen, session } = await renderNote(createComment(), client);

    await screen.getByRole('button', { name: 'Delete' }).click();

    await expect.poll(() => session.getState().error).toBe('Refused.');
    await expect.element(screen.getByText('Why?')).toBeVisible();
  });
});
