import type { ReviewTargetResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { ClientError, PairviewClosedError } from '../../../src/client/client-error.js';
import { LinkedReview } from '../../../src/start/linked-review.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { renderWithClient } from '../../support/helpers/render-with-client.js';

const LINKED_TARGET: ReviewTargetResponse = Object.freeze({
  repoId: 'blog-id',
  projectName: 'blog',
  baseRef: 'trunk',
  headRef: 'draft',
});

const NEVER_ANSWERS = (): Promise<never> => new Promise(() => undefined);

describe('LinkedReview', () => {
  it('says it is opening the review while it waits', async () => {
    const client = createFakeClient({ findReviewTarget: NEVER_ANSWERS });

    const screen = await renderWithClient(
      <LinkedReview reviewId="review-1" onOpen={vi.fn()} onChooseAnother={vi.fn()} />,
      client,
    );

    await expect.element(screen.getByText('Opening the review…')).toBeVisible();
  });

  it('opens the target of the linked review', async () => {
    const findReviewTarget = vi.fn(() => Promise.resolve(LINKED_TARGET));
    const onOpen = vi.fn();

    await renderWithClient(
      <LinkedReview reviewId="review-1" onOpen={onOpen} onChooseAnother={vi.fn()} />,
      createFakeClient({ findReviewTarget }),
    );

    await vi.waitFor(() => {
      expect(onOpen).toHaveBeenCalledWith(LINKED_TARGET);
    });
    expect(findReviewTarget).toHaveBeenCalledWith('review-1');
  });

  it('says why the review cannot open, and lets the user start another', async () => {
    const failure = new ClientError('The review does not exist.');
    const client = createFakeClient({ findReviewTarget: () => Promise.reject(failure) });
    const onChooseAnother = vi.fn();

    const screen = await renderWithClient(
      <LinkedReview reviewId="missing" onOpen={vi.fn()} onChooseAnother={onChooseAnother} />,
      client,
    );
    await expect.element(screen.getByText('The review does not exist.')).toBeVisible();
    await screen.getByRole('button', { name: 'Start another review' }).click();

    expect(onChooseAnother).toHaveBeenCalledOnce();
  });

  it('does not offer another review when Pairview has closed', async () => {
    const failure = new PairviewClosedError('Pairview has closed.');
    const client = createFakeClient({ findReviewTarget: () => Promise.reject(failure) });

    const screen = await renderWithClient(
      <LinkedReview reviewId="review-1" onOpen={vi.fn()} onChooseAnother={vi.fn()} />,
      client,
    );

    await expect.element(screen.getByText('Pairview has closed.')).toBeVisible();
    expect(screen.getByRole('button').elements()).toEqual([]);
  });
});
