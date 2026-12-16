import type { ChangedFilesResponse, LoadedReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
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

const TARGET = Object.freeze({
  repoId: 'shop-id',
  projectName: 'shop',
  baseRef: 'origin/main',
  headRef: 'feature/cart',
});

const SETTINGS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  compactDiff: false,
  compactFile: true,
});

const FILES: ChangedFilesResponse = Object.freeze([
  createFile({ path: 'a.ts', addedLines: 3, removedLines: 1, viewed: true }),
  createFile({ path: 'b.ts', addedLines: 2, removedLines: 4 }),
]);

interface TopBarCallbacks {
  readonly onChangeAllModes?: () => void;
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
  { onChangeAllModes = vi.fn(), onLeave = vi.fn() }: TopBarCallbacks = {},
): Promise<SessionScreen> {
  return renderWithSession(client, ({ loaded, busy, endingSettings }) => (
    <>
      <TopBar
        target={TARGET}
        loaded={loaded}
        busy={busy}
        endingSettings={endingSettings}
        lastApprovalMessage=""
        allMode="diff"
        settings={SETTINGS}
        onChangeSettings={vi.fn()}
        onChangeAllModes={onChangeAllModes}
        onLeave={onLeave}
      />
      <div className="note">
        <textarea aria-label="Draft" data-initial="" defaultValue="" />
      </div>
    </>
  ));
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
    await expect
      .element(screen.getByRole('button', { name: 'Refresh diff' }))
      .not.toBeInTheDocument();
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
    await expect.element(screen.getByLabelText('Files viewed')).toHaveAttribute('value', '1');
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
    const onChangeAllModes = vi.fn();
    const { screen } = await renderTopBar(createClient(), { onChangeAllModes });

    await screen.getByRole('button', { name: 'All: File' }).click();

    expect(onChangeAllModes).toHaveBeenCalledExactlyOnceWith('file');
  });

  it('refreshes the diff', async () => {
    const { promise, resolve } = Promise.withResolvers<LoadedReviewResponse>();
    const refreshReview = vi.fn(() => promise);
    const { screen } = await renderTopBar(createClient({ refreshReview }));

    await screen.getByRole('button', { name: 'Refresh diff' }).click();

    await expect.element(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();
    resolve(loadReview(createReview()));
    await expect.element(screen.getByRole('button', { name: 'Refresh diff' })).toBeEnabled();
    expect(refreshReview).toHaveBeenCalledExactlyOnceWith('review-1');
  });

  it('keeps the refresh button as wide while refreshing', async () => {
    const { promise, resolve } = Promise.withResolvers<LoadedReviewResponse>();
    const { screen } = await renderTopBar(createClient({ refreshReview: () => promise }));
    const button = screen.getByRole('button', { name: 'Refresh diff' }).element();
    const width = button.getBoundingClientRect().width;

    await userEvent.click(button);
    await expect.element(screen.getByRole('button', { name: 'Refreshing…' })).toBeDisabled();

    expect(button.getBoundingClientRect().width).toBe(width);
    resolve(loadReview(createReview()));
  });

  it('cannot go to the next unviewed file when every file was viewed', async () => {
    const viewedFiles = FILES.map((file) => ({ ...file, viewed: true }));
    const client = createClient({ getChangedFiles: () => Promise.resolve(viewedFiles) });
    const { screen } = await renderTopBar(client);

    await expect.element(screen.getByRole('button', { name: 'Next unviewed ↓' })).toBeDisabled();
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

    await screen.getByRole('button', { name: 'Refresh diff' }).click();

    expect(refreshReview).not.toHaveBeenCalled();
  });
});
