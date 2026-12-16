import type { ChangedFilesResponse, LoadedReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { ReviewClient } from '../../../src/client/review-client.js';
import type { Settings } from '../../../src/settings/settings.js';
import { TopBar } from '../../../src/review/top-bar.js';
import { createFakeClient, loadReview } from '../../support/fakes/fake-review-client.js';
import {
  createEndedReview,
  createFile,
  createReview,
  createSentReview,
} from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';
import '../../../src/styles/base.css';
import '../../../src/styles/review.css';

const TARGET = Object.freeze({
  repoId: 'shop-id',
  projectName: 'shop',
  baseRef: 'origin/main',
  headRef: 'feature/cart',
});

const SETTINGS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  allFilesMode: 'diff',
  compactDiff: false,
  compactFile: true,
});

const FILES: ChangedFilesResponse = Object.freeze([
  createFile({ path: 'a.ts', addedLines: 3, removedLines: 1, viewed: true }),
  createFile({ path: 'b.ts', addedLines: 2, removedLines: 4 }),
]);

interface TopBarCallbacks {
  readonly onChangeAllFilesMode?: () => void;
  readonly onLeave?: () => void;
}

function createClient(changes: Partial<ReviewClient> = {}): ReviewClient {
  return createFakeClient({ getChangedFiles: () => Promise.resolve(FILES), ...changes });
}

function createSentClient(changes: Partial<ReviewClient> = {}): ReviewClient {
  const loaded = loadReview(createSentReview());

  return createClient({
    openReview: () => Promise.resolve(loaded),
    refreshReview: () => Promise.resolve(loaded),
    ...changes,
  });
}

function renderTopBar(
  client: ReviewClient,
  { onChangeAllFilesMode = vi.fn(), onLeave = vi.fn() }: TopBarCallbacks = {},
): Promise<SessionScreen> {
  return renderWithSession(client, ({ loaded, busy, endingSettings }) => (
    <>
      <TopBar
        target={TARGET}
        loaded={loaded}
        busy={busy}
        endingSettings={endingSettings}
        lastApprovalMessage=""
        settings={SETTINGS}
        onChangeSettings={vi.fn()}
        onChangeAllFilesMode={onChangeAllFilesMode}
        onLeave={onLeave}
      />
      <div className="note">
        <textarea aria-label="Draft" data-initial="" defaultValue="" />
      </div>
    </>
  ));
}

async function chooseFileForAll(screen: SessionScreen['screen']): Promise<void> {
  await screen.getByRole('button', { name: 'Settings' }).click();
  await screen
    .getByRole('group', { name: 'Show all files as' })
    .getByRole('button', { name: 'File' })
    .click();
}

describe('TopBar', () => {
  it('shows what is compared and the round', async () => {
    const { screen } = await renderTopBar(createClient());

    await expect.element(screen.getByRole('button', { name: 'shop' })).toBeVisible();
    await expect.element(screen.getByTitle('Compare to: origin/main')).toBeVisible();
    await expect.element(screen.getByTitle('Compare with: feature/cart')).toBeVisible();
    await expect.element(screen.getByText('Round 1')).toBeVisible();
  });

  it('ends the review', async () => {
    const { screen } = await renderTopBar(createClient());

    await screen.getByRole('button', { name: 'End review' }).click();
    await screen.getByRole('dialog').getByRole('button', { name: 'End review' }).click();

    await expect.element(screen.getByText('Ended · read-only')).toBeVisible();
  });

  it('approves the review', async () => {
    const { screen } = await renderTopBar(createClient());

    await screen.getByRole('button', { name: 'Approve' }).click();
    await screen.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();

    await expect.element(screen.getByText('Approved · read-only')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('shows an ended review without the tools that would change it', async () => {
    const loaded = loadReview(createEndedReview());
    const { screen } = await renderTopBar(
      createClient({ openReview: () => Promise.resolve(loaded) }),
    );

    await expect.element(screen.getByText('Ended · read-only')).toBeVisible();
    await expect.element(screen.getByText('Round 1')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: 'End review' }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: /^Send review/ }))
      .not.toBeInTheDocument();
  });

  it('adds up the changed lines of every file', async () => {
    const { screen } = await renderTopBar(createClient());

    await expect.element(screen.getByText('+5')).toBeVisible();
    await expect.element(screen.getByText('−5')).toBeVisible();
  });

  it('shows how many files were viewed', async () => {
    const { screen } = await renderTopBar(createClient());

    await expect.element(screen.getByText('1 of 2 viewed')).toBeVisible();
    expect(screen.container.querySelector('progress')?.value).toBe(1);
  });

  it('has no comparison and nothing to copy before the first round is sent', async () => {
    const { screen } = await renderTopBar(createClient());

    await expect.element(screen.getByRole('group', { name: 'Compare' })).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole('button', { name: 'Copy for agent' }))
      .not.toBeInTheDocument();
  });

  it('compares since the last round once a round was sent', async () => {
    const { screen } = await renderTopBar(createSentClient());

    await expect.element(screen.getByText('Round 2')).toBeVisible();
    await expect
      .element(screen.getByRole('button', { name: 'Since last round' }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect.element(screen.getByRole('button', { name: 'Copy for agent' })).toBeVisible();
  });

  it('switches to the full comparison', async () => {
    const getChangedFiles = vi.fn(() => Promise.resolve(FILES));
    const { screen } = await renderTopBar(createSentClient({ getChangedFiles }));

    await screen.getByRole('button', { name: 'Full' }).click();

    await expect
      .element(screen.getByRole('button', { name: 'Full' }))
      .toHaveAttribute('aria-pressed', 'true');
    expect(getChangedFiles).toHaveBeenLastCalledWith('review-1', {
      snapshotId: 'snapshot-1',
      mode: 'full',
    });
  });

  it('shows every file as a whole file', async () => {
    const onChangeAllFilesMode = vi.fn();
    const { screen } = await renderTopBar(createClient(), { onChangeAllFilesMode });

    await chooseFileForAll(screen);

    expect(onChangeAllFilesMode).toHaveBeenCalledExactlyOnceWith('file');
  });

  it('keeps how files are shown when the user keeps the comment being written', async () => {
    const onChangeAllFilesMode = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { screen } = await renderTopBar(createClient(), { onChangeAllFilesMode });
    await screen.getByLabelText('Draft').fill('Half a thought');

    await chooseFileForAll(screen);

    expect(onChangeAllFilesMode).not.toHaveBeenCalled();
  });

  it('refreshes the diff', async () => {
    const { promise, resolve } = Promise.withResolvers<LoadedReviewResponse>();
    const refreshReview = vi.fn(() => promise);
    const { screen } = await renderTopBar(createClient({ refreshReview }));

    await screen.getByRole('button', { name: 'Refresh' }).click();

    const button = screen.getByRole('button', { name: 'Refresh' });
    await expect.element(button).toBeDisabled();
    await expect.element(button).toHaveAttribute('aria-busy', 'true');
    resolve(loadReview(createReview()));
    await expect.element(button).toBeEnabled();
    expect(refreshReview).toHaveBeenCalledExactlyOnceWith('review-1');
  });

  it('goes back to choose another project', async () => {
    const onLeave = vi.fn();
    const { screen } = await renderTopBar(createClient(), { onLeave });

    await screen.getByRole('button', { name: 'shop' }).click();

    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('stays when the user keeps the comment being written', async () => {
    const onLeave = vi.fn();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { screen } = await renderTopBar(createClient(), { onLeave });
    await screen.getByLabelText('Draft').fill('Half a thought');

    await screen.getByRole('button', { name: 'shop' }).click();

    expect(confirm).toHaveBeenCalledOnce();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('does not refresh when the user keeps the comment being written', async () => {
    const refreshReview = vi.fn(() => Promise.resolve(loadReview(createReview())));
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { screen } = await renderTopBar(createClient({ refreshReview }));
    await screen.getByLabelText('Draft').fill('Half a thought');

    await screen.getByRole('button', { name: 'Refresh' }).click();

    expect(refreshReview).not.toHaveBeenCalled();
  });
});
