import type { ChangeSettingsBody, ReviewResponse, SettingsResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { EndReview } from '../../../src/review/end-review.js';
import {
  ASKS_ALWAYS,
  createFakeClient,
  loadReview,
} from '../../support/fakes/fake-review-client.js';
import {
  createComment,
  createEndedReview,
  createReview,
} from '../../support/fixtures/review-fixtures.js';

const answerEnded = (): Promise<ReviewResponse> => Promise.resolve(createEndedReview());
const answerSettings = (changes: ChangeSettingsBody): Promise<SettingsResponse> =>
  Promise.resolve({ ...ASKS_ALWAYS, ...changes });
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
  return createFakeClient({ openReview: () => Promise.resolve(loadReview(review)), ...changes });
}

function renderEnd(client: ReviewClient): Promise<SessionScreen> {
  return renderWithSession(client, ({ loaded, busy, endingSettings }) => (
    <>
      <EndReview review={loaded.review} busy={busy} endingSettings={endingSettings} />
      <div className="note">
        <textarea aria-label="Draft" data-initial="" defaultValue="" />
      </div>
    </>
  ));
}

async function clickEnd({ screen }: SessionScreen): Promise<void> {
  await screen.getByRole('button', { name: 'End review' }).click();
}

describe('EndReview', () => {
  it('asks before ending a review without unsent comments', async () => {
    const endReview = vi.fn(answerEnded);
    const rendered = await renderEnd(createClient(createReview(), { endReview }));

    await clickEnd(rendered);

    const { screen } = rendered;
    await expect.element(screen.getByRole('dialog', { name: 'End the review?' })).toBeVisible();
    await expect.element(screen.getByText('It becomes read-only and cannot reopen.')).toBeVisible();
    expect(endReview).not.toHaveBeenCalled();
  });

  it('asks before ending a review with unsent comments', async () => {
    const endReview = vi.fn(answerEnded);
    const rendered = await renderEnd(createClient(createReviewWithComments(2), { endReview }));

    await clickEnd(rendered);

    const { screen } = rendered;
    const title = 'End the review with 2 unsent comments?';
    await expect.element(screen.getByRole('dialog', { name: title })).toBeVisible();
    await expect.element(screen.getByText(/They stay in the review, read-only/)).toBeVisible();
    expect(endReview).not.toHaveBeenCalled();
  });

  it('ends the review once the user confirms, and keeps asking next time', async () => {
    const endReview = vi.fn(answerEnded);
    const changeSettings = vi.fn(answerSettings);
    const client = createClient(createReviewWithComments(1), { endReview, changeSettings });
    const rendered = await renderEnd(client);
    await clickEnd(rendered);

    await rendered.screen.getByRole('dialog').getByRole('button', { name: 'End review' }).click();

    await expect.element(rendered.screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(endReview).toHaveBeenCalledExactlyOnceWith('review-1', { allowUnsentComments: true });
    expect(changeSettings).not.toHaveBeenCalled();
  });

  it.each([
    [0, { askBeforeEnding: false }],
    [1, { askBeforeEndingWithUnsentComments: false }],
  ])(
    'stops asking for a review with %i unsent comments when the user chooses so',
    async (unsentCount, change) => {
      const changeSettings = vi.fn(answerSettings);
      const review = createReviewWithComments(unsentCount);
      const rendered = await renderEnd(createClient(review, { changeSettings }));
      await clickEnd(rendered);

      await rendered.screen.getByLabelText("Don't ask again").click();
      await rendered.screen.getByRole('dialog').getByRole('button', { name: 'End review' }).click();

      expect(changeSettings).toHaveBeenCalledExactlyOnceWith(change);
    },
  );

  it.each([
    [0, { askBeforeEnding: false }],
    [1, { askBeforeEndingWithUnsentComments: false }],
  ])(
    'ends a review with %i unsent comments at once when the user asked not to be asked',
    async (unsentCount, change) => {
      const endReview = vi.fn(answerEnded);
      const client = createClient(createReviewWithComments(unsentCount), {
        endReview,
        getSettings: () => Promise.resolve({ ...ASKS_ALWAYS, ...change }),
      });
      const rendered = await renderEnd(client);

      await clickEnd(rendered);

      await expect.element(rendered.screen.getByRole('dialog')).not.toBeInTheDocument();
      expect(endReview).toHaveBeenCalledExactlyOnceWith('review-1', { allowUnsentComments: true });
    },
  );

  it.each([
    [0, { askBeforeEndingWithUnsentComments: false }, 'End the review?'],
    [1, { askBeforeEnding: false }, 'End the review with 1 unsent comment?'],
  ])(
    'still asks for a review with %i unsent comments when only the other question is off',
    async (unsentCount, change, title) => {
      const client = createClient(createReviewWithComments(unsentCount), {
        getSettings: () => Promise.resolve({ ...ASKS_ALWAYS, ...change }),
      });
      const rendered = await renderEnd(client);

      await clickEnd(rendered);

      await expect.element(rendered.screen.getByRole('dialog', { name: title })).toBeVisible();
    },
  );

  it('closes without ending', async () => {
    const endReview = vi.fn(answerEnded);
    const rendered = await renderEnd(createClient(createReviewWithComments(1), { endReview }));
    await clickEnd(rendered);

    await rendered.screen.getByRole('button', { name: 'Cancel' }).click();

    await expect.element(rendered.screen.getByRole('dialog')).not.toBeInTheDocument();
    expect(endReview).not.toHaveBeenCalled();
  });

  it('does not end while the user keeps the comment being written', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const endReview = vi.fn(answerEnded);
    const rendered = await renderEnd(createClient(createReview(), { endReview }));
    await rendered.screen.getByLabelText('Draft').fill('Half a thought');

    await clickEnd(rendered);

    expect(endReview).not.toHaveBeenCalled();
  });
});
