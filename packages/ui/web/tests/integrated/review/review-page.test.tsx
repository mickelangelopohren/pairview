import type { LoadedReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import { userEvent } from 'vitest/browser';
import { ClientError, PairviewClosedError } from '../../../src/client/client-error.js';
import { createFakeBackend, type FakeFile } from '../../support/fakes/fake-review-backend.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { renderReviewPage } from '../../support/helpers/render-review-page.js';

const CART_FILE: FakeFile = Object.freeze({
  path: 'src/cart.ts',
  lines: ['export const total = 0;'],
});
const FILES: readonly FakeFile[] = Object.freeze([
  CART_FILE,
  { path: 'src/price.ts', lines: ['export const price = 1;'] },
]);

function getRow(line: number): HTMLTableRowElement {
  const number = document.querySelector(`[data-line-new-num="${String(line)}"]`);
  const row = number?.closest('tr');

  if (row === null || row === undefined) throw new Error(`There is no line ${String(line)}`);

  return row;
}

function getPlusButton(line: number): HTMLElement {
  const button = getRow(line).querySelector<HTMLElement>('.diff-add-widget');

  if (button === null) throw new Error(`Line ${String(line)} has no +`);

  return button;
}

describe('ReviewPage', () => {
  it('says that it is comparing the branches', async () => {
    const { promise } = Promise.withResolvers<LoadedReviewResponse>();
    const screen = await renderReviewPage(createFakeClient({ openReview: () => promise }));

    await expect.element(screen.getByText('Comparing the branches…')).toBeVisible();
  });

  it('says why the review could not open, and lets the user go back', async () => {
    const onLeave = vi.fn();
    const openReview = (): Promise<never> =>
      Promise.reject(new ClientError('The branch does not exist.'));
    const screen = await renderReviewPage(createFakeClient({ openReview }), { onLeave });

    await expect.element(screen.getByText('The branch does not exist.')).toBeVisible();
    await screen.getByRole('button', { name: 'Choose another project or branch' }).click();

    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('offers no way back when Pairview has closed', async () => {
    const openReview = (): Promise<never> =>
      Promise.reject(new PairviewClosedError('Pairview has closed.'));
    const screen = await renderReviewPage(createFakeClient({ openReview }));

    await expect.element(screen.getByText('Pairview has closed.')).toBeVisible();
    expect(screen.getByRole('button').elements()).toEqual([]);
  });

  it('shows the changed files', async () => {
    const screen = await renderReviewPage(createFakeBackend(FILES).client);

    const fileList = screen.getByRole('navigation', { name: 'Changed files' });
    await expect.element(fileList.getByText('cart.ts')).toBeVisible();
    await expect.element(fileList.getByText('price.ts')).toBeVisible();
    await expect.element(screen.getByRole('heading', { name: 'src/cart.ts' })).toBeVisible();
    await expect.element(screen.getByRole('heading', { name: 'src/price.ts' })).toBeVisible();
  });

  it('shows why an action failed until the message is closed', async () => {
    const { client } = createFakeBackend(FILES);
    client.refreshReview = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
    const screen = await renderReviewPage(client);

    await screen.getByRole('button', { name: 'Refresh' }).click();

    await expect.element(screen.getByRole('alert')).toBeVisible();
    expect(screen.getByRole('alert').element().textContent).toContain('Refused.');
    await screen.getByRole('alert').getByRole('button', { name: 'Close' }).click();
    await expect.element(screen.getByRole('alert')).not.toBeInTheDocument();
  });

  it('reviews a round from the first comment to the next round', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const backend = createFakeBackend([CART_FILE]);
    const screen = await renderReviewPage(backend.client);
    await expect.element(screen.getByText('export const total = 0;')).toBeVisible();

    await userEvent.hover(getRow(1));
    await userEvent.click(getPlusButton(1));
    await screen.getByLabelText('Comment').fill('Name it cartTotal');
    await screen.getByRole('button', { name: 'Add comment' }).click();
    await expect.element(screen.getByText('Name it cartTotal')).toBeVisible();
    await expect.element(screen.getByText('1 comment')).toBeVisible();

    await screen.getByLabelText('Viewed').click();
    await expect.element(screen.getByText('All 1 viewed')).toBeVisible();

    await screen.getByRole('button', { name: /^Send review/ }).click();
    await screen.getByRole('button', { name: 'Send round 1' }).click();
    await expect.element(screen.getByText('Round 2')).toBeVisible();
    await screen.getByRole('button', { name: 'Copy for agent' }).click();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(
      '# Round 1\n- src/cart.ts: Name it cartTotal',
    );

    await expect
      .element(screen.getByRole('button', { name: 'Since last round' }))
      .toHaveAttribute('aria-pressed', 'true');
    expect(backend.getReview().sentRounds[0]?.comments).toHaveLength(1);
  });

  describe('commenting on a whole file', () => {
    async function startComment(): Promise<RenderResult> {
      const screen = await renderReviewPage(createFakeBackend([CART_FILE]).client);
      await screen.getByRole('button', { name: 'Comment', exact: true }).click();
      await screen.getByLabelText('Comment').fill('Split this file');

      return screen;
    }

    it('shows the comment at the start of the file, in every view', async () => {
      const screen = await startComment();
      await screen.getByRole('button', { name: 'Add comment' }).click();

      await expect.element(screen.getByText('Split this file')).toBeVisible();
      await expect.element(screen.getByText('1 comment')).toBeVisible();

      await screen.getByRole('button', { name: 'File', exact: true }).click();
      await expect.element(screen.getByText('Whole file')).toBeVisible();
      await expect.element(screen.getByText('Split this file')).toBeVisible();
    });

    it.each(['File', 'Refresh'])('drops the draft with %s, once the user agrees', async (name) => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      const screen = await startComment();
      const button = screen.getByRole('button', { name, exact: true });

      await button.click();
      await expect.element(screen.getByLabelText('Comment')).toHaveValue('Split this file');

      confirm.mockReturnValue(true);
      await button.click();
      await expect.element(screen.getByLabelText('Comment')).not.toBeInTheDocument();
    });

    it('does not bring a dropped draft back when a viewed file opens again', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const screen = await startComment();

      await screen.getByLabelText('Viewed').click();
      await expect.element(screen.getByLabelText('Viewed')).toBeChecked();
      await screen.getByLabelText('Viewed').click();

      await expect.element(screen.getByText('export const total = 0;')).toBeVisible();
      await expect.element(screen.getByLabelText('Comment')).not.toBeInTheDocument();
    });
  });

  it('shows comments of sent rounds as sent', async () => {
    const backend = createFakeBackend([CART_FILE]);
    await backend.client.addComment('review-1', {
      roundId: 'round-1',
      path: 'src/cart.ts',
      side: 'new',
      line: 1,
      codeLines: ['export const total = 0;'],
      body: 'Name it cartTotal',
    });
    await backend.client.sendReview('review-1', { roundId: 'round-1', snapshotId: 'snapshot-1' });

    const screen = await renderReviewPage(backend.client);

    await expect.element(screen.getByText('Line 1 · Sent in round 1')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('says Pairview is closing when the last review ended', async () => {
    const { client } = createFakeBackend([CART_FILE]);
    const getStatus = () => Promise.resolve({ closing: true });
    const screen = await renderReviewPage({ ...client, getStatus });
    await expect.element(screen.getByText('export const total = 0;')).toBeVisible();

    await screen.getByRole('button', { name: 'End review' }).click();
    await screen.getByRole('dialog').getByRole('button', { name: 'End review' }).click();

    await expect.element(screen.getByRole('heading', { name: 'Review ended' })).toBeVisible();
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('Pairview is closing. You can close this tab.');
    await expect.element(screen.getByText('export const total = 0;')).not.toBeInTheDocument();
  });

  it('says Pairview is closing when the last review was approved', async () => {
    const backend = createFakeBackend([CART_FILE]);
    const getStatus = () => Promise.resolve({ closing: true });
    const screen = await renderReviewPage({ ...backend.client, getStatus });

    await screen.getByRole('button', { name: 'Approve' }).click();
    await screen.getByLabelText(/Message for the agent/).fill('Open the PR');
    await screen.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();

    await expect.element(screen.getByRole('heading', { name: 'Review approved' })).toBeVisible();
    expect(backend.getReview().approval).toEqual({ message: 'Open the PR' });
  });

  it('ends a review with an unsent comment, then shows it read-only', async () => {
    const backend = createFakeBackend([CART_FILE]);
    const screen = await renderReviewPage(backend.client);
    await expect.element(screen.getByText('export const total = 0;')).toBeVisible();
    await userEvent.hover(getRow(1));
    await userEvent.click(getPlusButton(1));
    await screen.getByLabelText('Comment').fill('Name it cartTotal');
    await screen.getByRole('button', { name: 'Add comment' }).click();

    await screen.getByRole('button', { name: 'End review' }).click();
    await screen.getByLabelText("Don't ask again").click();
    await screen.getByRole('dialog').getByRole('button', { name: 'End review' }).click();

    await expect.element(screen.getByText('Ended · read-only')).toBeVisible();
    await expect.element(screen.getByText('Name it cartTotal')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await expect.element(screen.getByLabelText('Viewed')).toBeDisabled();
    expect(document.querySelector('.diff-add-widget')).toBeNull();
    expect(backend.getReview().status).toBe('ended');
    expect(backend.getSettings()).toEqual({
      askBeforeEnding: true,
      askBeforeEndingWithUnsentComments: false,
    });
  });
});
