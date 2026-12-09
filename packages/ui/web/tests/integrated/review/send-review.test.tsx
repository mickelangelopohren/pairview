import type { ReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { SendReview } from '../../../src/review/send-review.js';
import { createFakeClient, loadReview } from '../../support/fakes/fake-review-client.js';
import {
  createComment,
  createReview,
  createSentReview,
} from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';

function createReviewWithComments(count: number): ReviewResponse {
  const review = createReview();
  const comments = Array.from({ length: count }, (_, index) =>
    createComment({ id: `comment-${String(index)}` }),
  );

  return { ...review, openRound: { ...review.openRound, comments } };
}

function createClient(review: ReviewResponse, changes: Partial<ReviewClient> = {}): ReviewClient {
  return createFakeClient({
    openReview: () => Promise.resolve(loadReview(review)),
    refreshReview: () => Promise.resolve(loadReview(createSentReview())),
    ...changes,
  });
}

function renderSend(client: ReviewClient): Promise<SessionScreen> {
  return renderWithSession(client, ({ loaded, busy }) => (
    <>
      <SendReview review={loaded.review} busy={busy} />
      <div className="note">
        <textarea aria-label="Draft" data-initial="" defaultValue="" />
      </div>
    </>
  ));
}

// The button also holds the comment count, which is part of its name.
const SEND_BUTTON = Object.freeze({ name: /^Send review/ });

async function openDialog(client: ReviewClient): Promise<SessionScreen> {
  const rendered = await renderSend(client);
  await rendered.screen.getByRole('button', SEND_BUTTON).click();

  return rendered;
}

describe('SendReview', () => {
  it('counts the comments of the round', async () => {
    const { screen } = await renderSend(createClient(createReviewWithComments(2)));

    await expect.element(screen.getByRole('button', SEND_BUTTON).getByText('2')).toBeVisible();
  });

  it('asks before sending a round with comments', async () => {
    const { screen } = await openDialog(createClient(createReviewWithComments(2)));

    await expect.element(screen.getByRole('dialog', { name: 'Send round 1?' })).toBeVisible();
    await expect
      .element(screen.getByText('It has 2 comments. You cannot change them after sending.'))
      .toBeVisible();
  });

  it('says when the round has no comments', async () => {
    const { screen } = await openDialog(createClient(createReview()));

    await expect.element(screen.getByText('This round has no comments.')).toBeVisible();
  });

  it('closes without sending', async () => {
    const sendReview = vi.fn(() => Promise.resolve(createReview()));
    const { screen } = await openDialog(createClient(createReview(), { sendReview }));

    await screen.getByRole('button', { name: 'Cancel' }).click();

    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(sendReview).not.toHaveBeenCalled();
  });

  it('sends the round and opens the next one', async () => {
    const sendReview = vi.fn(() => Promise.resolve(createReview()));
    const { screen } = await openDialog(createClient(createReview(), { sendReview }));

    await screen.getByRole('button', { name: 'Send round 1' }).click();

    await expect.element(screen.getByRole('dialog', { name: 'Round 1 sent' })).toBeVisible();
    await expect
      .element(screen.getByText('Copy it and paste it to your agent. Round 2 is now open.'))
      .toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Copy for agent' })).toBeVisible();
    expect(sendReview).toHaveBeenCalledExactlyOnceWith('review-1', {
      roundId: 'round-1',
      snapshotId: 'snapshot-1',
    });
  });

  it('closes after sending', async () => {
    const { screen } = await openDialog(createClient(createReview()));
    await screen.getByRole('button', { name: 'Send round 1' }).click();

    await screen.getByRole('button', { name: 'Close' }).click();

    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes and keeps the round open when sending fails', async () => {
    const sendReview = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
    const { screen, session } = await openDialog(createClient(createReview(), { sendReview }));

    await screen.getByRole('button', { name: 'Send round 1' }).click();

    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(session.getState().error).toBe('Refused.');
  });

  it('does not open while the user keeps the comment being written', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { screen } = await renderSend(createClient(createReview()));
    await screen.getByLabelText('Draft').fill('Half a thought');

    await screen.getByRole('button', SEND_BUTTON).click();

    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  });
});
