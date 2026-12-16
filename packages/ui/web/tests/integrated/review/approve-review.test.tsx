import type { ReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { ApproveReview } from '../../../src/review/approve-review.js';
import { createFakeClient, loadReview } from '../../support/fakes/fake-review-client.js';
import {
  createApprovedReview,
  createComment,
  createReview,
} from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';
import '../../../src/styles/base.css';
import '../../../src/styles/review.css';

const answerApproved = (): Promise<ReviewResponse> => Promise.resolve(createApprovedReview());

function renderApprove(changes: Partial<ReviewClient>): Promise<SessionScreen> {
  return renderWithSession(createFakeClient(changes), ({ loaded, busy, lastApprovalMessage }) => (
    <>
      <ApproveReview review={loaded.review} busy={busy} lastMessage={lastApprovalMessage} />
      <div className="note">
        <textarea aria-label="Draft" data-initial="" defaultValue="" />
      </div>
    </>
  ));
}

async function openDialog({ screen }: SessionScreen): Promise<void> {
  await screen.getByRole('button', { name: 'Approve' }).click();
}

async function confirmApproval({ screen }: SessionScreen): Promise<void> {
  await screen.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
}

describe('ApproveReview', () => {
  it('asks for a message before approving', async () => {
    const approveReview = vi.fn(answerApproved);
    const rendered = await renderApprove({ approveReview });

    await openDialog(rendered);

    const { screen } = rendered;
    const dialog = screen.getByRole('dialog', { name: 'Approve the changes?' });
    await expect.element(dialog).toBeVisible();
    await expect.element(screen.getByLabelText(/Message for the agent/)).toHaveValue('');
    await expect.element(screen.getByText(/unsent comment/)).not.toBeInTheDocument();
    expect(approveReview).not.toHaveBeenCalled();
  });

  it('approves with what the user wrote', async () => {
    const approveReview = vi.fn(answerApproved);
    const rendered = await renderApprove({ approveReview });
    await openDialog(rendered);

    await rendered.screen.getByLabelText(/Message for the agent/).fill('Open the PR');
    await confirmApproval(rendered);

    await expect.element(rendered.screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(approveReview).toHaveBeenCalledExactlyOnceWith('review-1', {
      message: 'Open the PR',
      allowUnsentComments: true,
    });
  });

  it("offers the project's last message, which the user can clear", async () => {
    const approveReview = vi.fn(answerApproved);
    const findLastApproval = vi.fn(() => Promise.resolve({ message: 'Commit it' }));
    const rendered = await renderApprove({ approveReview, findLastApproval });
    await openDialog(rendered);
    const field = rendered.screen.getByLabelText(/Message for the agent/);
    await expect.element(field).toHaveValue('Commit it');

    await field.clear();
    await confirmApproval(rendered);

    expect(findLastApproval).toHaveBeenCalledExactlyOnceWith('repo');
    expect(approveReview).toHaveBeenCalledExactlyOnceWith('review-1', {
      message: '',
      allowUnsentComments: true,
    });
  });

  it('warns about unsent comments', async () => {
    const review = createReview();
    const openRound = { ...review.openRound, comments: [createComment()] };
    const loaded = loadReview({ ...review, openRound });
    const rendered = await renderApprove({ openReview: () => Promise.resolve(loaded) });

    await openDialog(rendered);

    await expect.element(rendered.screen.getByText(/It has 1 unsent comment,/)).toBeVisible();
  });

  it('closes without approving, and keeps what the user wrote', async () => {
    const approveReview = vi.fn(answerApproved);
    const rendered = await renderApprove({ approveReview });
    const { screen } = rendered;
    await openDialog(rendered);
    await screen.getByLabelText(/Message for the agent/).fill('Open the PR');

    await screen.getByRole('button', { name: 'Cancel' }).click();
    await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
    await openDialog(rendered);

    await expect.element(screen.getByLabelText(/Message for the agent/)).toHaveValue('Open the PR');
    expect(approveReview).not.toHaveBeenCalled();
  });

  it('does not open while the user keeps the comment being written', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const rendered = await renderApprove({});
    await rendered.screen.getByLabelText('Draft').fill('Half a thought');

    await openDialog(rendered);

    await expect.element(rendered.screen.getByRole('dialog')).not.toBeInTheDocument();
  });

  it('lets the message grow in height only, so it stays inside the popup', async () => {
    const rendered = await renderApprove({});

    await openDialog(rendered);

    const message = rendered.screen.getByLabelText(/Message for the agent/);
    await expect.element(message).toHaveStyle({ resize: 'vertical' });
  });
});
