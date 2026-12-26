import type { ChangedFilesResponse, FileBytesResponse, FileDiffResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { ClientContext } from '../../../src/client/client-context.js';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { FileCard } from '../../../src/file/file-card.js';
import type { FileMode } from '../../../src/file/file-source.js';
import { measureDistance } from '../../../src/review/files-pane.js';
import { ReviewEndedContext } from '../../../src/review/review-ended-context.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import {
  createComment,
  createDiff,
  createFile,
  createReview,
} from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

interface CardOptions {
  readonly commentsKey?: string;
  readonly onChangeMode?: (path: string, mode: FileMode) => void;
  readonly ended?: boolean;
}

const SOURCE = Object.freeze({
  reviewId: 'review-1',
  snapshotId: 'snapshot-1',
  comparison: 'full',
} as const);
const PANE_HEIGHT = 300;
const SPACE_BELOW = 2000;
const SCROLLED_PAST_START = 200;

function createClient(
  files: ChangedFilesResponse = [createFile()],
  changes: Partial<ReviewClient> = {},
): ReviewClient {
  return createFakeClient({
    getChangedFiles: () => Promise.resolve(files),
    getFileDiff: () => Promise.resolve(createDiff()),
    ...changes,
  });
}

function renderCard(client: ReviewClient, options: CardOptions = {}): Promise<SessionScreen> {
  const { commentsKey = '', onChangeMode = vi.fn(), ended = false } = options;

  return renderWithSession(client, ({ loaded }) => (
    <ClientContext value={client}>
      <ReviewEndedContext value={ended}>
        <main style={{ height: PANE_HEIGHT, overflow: 'auto', overflowAnchor: 'none' }}>
          {loaded.files.map((file) => (
            <FileCard
              key={file.path}
              file={file}
              source={SOURCE}
              mode="diff"
              theme="dark"
              commentsKey={commentsKey}
              onChangeMode={onChangeMode}
            />
          ))}
          <div style={{ height: SPACE_BELOW }} />
        </main>
      </ReviewEndedContext>
    </ClientContext>
  ));
}

function createTallDiff(): FileDiffResponse {
  const newLines = Array.from({ length: 100 }, (_, index) => `line ${String(index + 1)}`);
  const lines = newLines.map((text, index) => ({
    kind: 'added' as const,
    newLine: index + 1,
    text,
  }));

  return createDiff({ status: 'added', hunks: [{ lines }], oldLines: [], newLines });
}

function getCard({ screen }: SessionScreen): HTMLElement {
  const card = screen.container.querySelector<HTMLElement>('section[data-path="a.ts"]');

  if (card === null) throw new Error('There is no file card');

  return card;
}

async function startEditingComment(rendered: SessionScreen): Promise<void> {
  const { screen } = rendered;
  await screen.getByRole('button', { name: 'Edit' }).click();
  await screen.getByLabelText('Comment').fill('Why not?');
}

describe('FileCard', () => {
  it('shows the file and how it changed', async () => {
    const file = createFile({ status: 'added', addedLines: 7, removedLines: 0 });
    const { screen } = await renderCard(createClient([file]));

    await expect.element(screen.getByRole('heading', { name: 'a.ts' })).toBeVisible();
    await expect.element(screen.getByText('added')).toBeVisible();
    await expect.element(screen.getByText('+7')).toBeVisible();
    await expect.element(screen.getByText('−0')).toBeVisible();
  });

  it('counts the comments of the file', async () => {
    const commentsKey = 'comment-1@date comment-2@date';
    const { screen } = await renderCard(createClient(), { commentsKey });

    await expect.element(screen.getByText('2 comments')).toBeVisible();
  });

  it('shows no count when the file has no comments', async () => {
    const { screen } = await renderCard(createClient());

    await expect.element(screen.getByText(/comment/)).not.toBeInTheDocument();
  });

  it('loads and shows the code', async () => {
    const getFileDiff = vi.fn(() => Promise.resolve(createDiff()));
    const { screen } = await renderCard(createClient(undefined, { getFileDiff }));

    await expect.element(screen.getByText('old two')).toBeVisible();
    expect(getFileDiff).toHaveBeenCalledWith('review-1', {
      snapshotId: 'snapshot-1',
      path: 'a.ts',
      mode: 'full',
    });
  });

  it('tells when the encoding of the file changed', async () => {
    const getFileDiff = (): Promise<FileDiffResponse> =>
      Promise.resolve(createDiff({ encodingChanged: true }));
    const { screen } = await renderCard(createClient([createFile()], { getFileDiff }));

    await expect.element(screen.getByText('encoding changed')).toBeVisible();
  });

  it('tells nothing about an encoding that did not change', async () => {
    const { screen } = await renderCard(createClient());
    await expect.element(screen.getByText('old two')).toBeVisible();

    await expect.element(screen.getByText('encoding changed')).not.toBeInTheDocument();
  });

  it('cannot mark a file of an ended review as viewed', async () => {
    const { screen } = await renderCard(createClient(), { ended: true });

    await expect.element(screen.getByLabelText('Viewed')).toBeDisabled();
  });

  it('does not load a file that was viewed', async () => {
    const getFileDiff = vi.fn(() => Promise.resolve(createDiff()));
    const client = createClient([createFile({ viewed: true })], { getFileDiff });
    const { screen } = await renderCard(client);

    await expect.element(screen.getByLabelText('Viewed')).toBeChecked();
    await waitForFrames();

    expect(getFileDiff).not.toHaveBeenCalled();
  });

  it('hides the code once the file is viewed', async () => {
    const setViewed = vi.fn(() => Promise.resolve(createReview()));
    const rendered = await renderCard(createClient(undefined, { setViewed }));
    const { screen } = rendered;
    await expect.element(screen.getByText('old two')).toBeVisible();

    await screen.getByLabelText('Viewed').click();

    await expect.element(screen.getByText('old two')).not.toBeInTheDocument();
    expect(setViewed).toHaveBeenCalledExactlyOnceWith('review-1', {
      viewed: true,
      path: 'a.ts',
      contentHash: 'hash',
    });
  });

  it('shows the code again when the file is no longer viewed', async () => {
    const client = createClient([createFile({ viewed: true })]);
    const { screen } = await renderCard(client);

    await screen.getByLabelText('Viewed').click();

    await expect.element(screen.getByText('old two')).toBeVisible();
  });

  it('brings the start of the file back when viewed after scrolling past it', async () => {
    const client = createClient(undefined, {
      getFileDiff: () => Promise.resolve(createTallDiff()),
    });
    const rendered = await renderCard(client);
    const { screen } = rendered;
    await expect.element(screen.getByText('line 1', { exact: true })).toBeVisible();
    const card = getCard(rendered);
    const pane = card.parentElement;

    if (pane === null) throw new Error('There is no files pane');

    pane.scrollTop = SCROLLED_PAST_START;
    // A user click would first scroll the box into view, which is the case this test avoids.
    const checkbox = screen.getByLabelText('Viewed').element();

    if (!(checkbox instanceof HTMLInputElement)) throw new Error('There is no Viewed box');

    checkbox.click();

    await expect.poll(() => measureDistance(card)).toBeCloseTo(0, 0);
  });

  it('switches to the whole file', async () => {
    const onChangeMode = vi.fn();
    const { screen } = await renderCard(createClient(), { onChangeMode });

    await screen.getByRole('button', { name: 'File' }).click();

    expect(onChangeMode).toHaveBeenCalledExactlyOnceWith('a.ts', 'file');
  });

  it('cannot show a deleted file whole', async () => {
    const { screen } = await renderCard(createClient([createFile({ status: 'deleted' })]));

    await expect.element(screen.getByRole('button', { name: 'File' })).toBeDisabled();
  });

  describe('while a comment is being written', () => {
    function createCommentedClient(changes: Partial<ReviewClient> = {}): ReviewClient {
      const diff = createDiff({ comments: [createComment()] });

      return createClient(undefined, { getFileDiff: () => Promise.resolve(diff), ...changes });
    }

    it('keeps the view when the user keeps the comment', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const onChangeMode = vi.fn();
      const rendered = await renderCard(createCommentedClient(), { onChangeMode });
      await startEditingComment(rendered);

      await rendered.screen.getByRole('button', { name: 'File' }).click();

      expect(onChangeMode).not.toHaveBeenCalled();
    });

    it('stays unviewed when the user keeps the comment', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(false);
      const setViewed = vi.fn(() => Promise.resolve(createReview()));
      const rendered = await renderCard(createCommentedClient({ setViewed }));
      await startEditingComment(rendered);

      await rendered.screen.getByLabelText('Viewed').click();

      await expect.element(rendered.screen.getByLabelText('Viewed')).not.toBeChecked();
      expect(setViewed).not.toHaveBeenCalled();
    });

    it('goes on when the user lets the comment go', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const onChangeMode = vi.fn();
      const rendered = await renderCard(createCommentedClient(), { onChangeMode });
      await startEditingComment(rendered);

      await rendered.screen.getByRole('button', { name: 'File' }).click();

      expect(onChangeMode).toHaveBeenCalledExactlyOnceWith('a.ts', 'file');
    });
  });

  describe('commenting on the whole file', () => {
    async function startComment({ screen }: SessionScreen): Promise<void> {
      await screen.getByRole('button', { name: 'Comment', exact: true }).click();
    }

    it('saves the comment and closes the form', async () => {
      const addComment = vi.fn(() => Promise.resolve(createReview()));
      const rendered = await renderCard(createClient(undefined, { addComment }));
      const { screen } = rendered;

      await startComment(rendered);
      await expect.element(screen.getByText('Whole file')).toBeVisible();
      await screen.getByLabelText('Comment').fill('Split this file');
      await screen.getByRole('button', { name: 'Add comment' }).click();

      await expect.element(screen.getByLabelText('Comment')).not.toBeInTheDocument();
      expect(addComment).toHaveBeenCalledExactlyOnceWith('review-1', {
        roundId: 'round-1',
        path: 'a.ts',
        wholeFile: true,
        body: 'Split this file',
      });
    });

    it('keeps the form and the text when saving fails', async () => {
      const addComment = vi.fn(() => Promise.reject(new ClientError('Refused.')));
      const rendered = await renderCard(createClient(undefined, { addComment }));
      const { screen } = rendered;

      await startComment(rendered);
      await screen.getByLabelText('Comment').fill('Split this file');
      await screen.getByRole('button', { name: 'Add comment' }).click();

      await expect.poll(() => rendered.session.getState().error).toBe('Refused.');
      await expect.element(screen.getByLabelText('Comment')).toHaveValue('Split this file');
    });

    it('closes the form on Cancel', async () => {
      const rendered = await renderCard(createClient());
      await startComment(rendered);

      await rendered.screen.getByRole('button', { name: 'Cancel' }).click();

      await expect.element(rendered.screen.getByLabelText('Comment')).not.toBeInTheDocument();
    });

    it.each([
      ['a file that is not text', { status: 'modified', binary: true } as const],
      ['a deleted file', { status: 'deleted', newLines: [] } as const],
    ])('works on %s', async (_, changes) => {
      const diff = createDiff({ hunks: [], ...changes });
      const getFileDiff = (): Promise<FileDiffResponse> => Promise.resolve(diff);
      const files = [createFile({ status: changes.status })];
      const rendered = await renderCard(createClient(files, { getFileDiff }));

      await startComment(rendered);

      await expect.element(rendered.screen.getByLabelText('Comment')).toBeVisible();
    });

    it('brings the form on the screen from the middle of a long file', async () => {
      const getFileDiff = (): Promise<FileDiffResponse> => Promise.resolve(createTallDiff());
      const rendered = await renderCard(createClient(undefined, { getFileDiff }));
      const { screen } = rendered;
      await expect.element(screen.getByText('line 1', { exact: true })).toBeVisible();
      const card = getCard(rendered);
      card.parentElement?.scrollTo(0, SCROLLED_PAST_START);

      // A user click would first scroll the button into view, which is the case this test avoids.
      card.querySelector<HTMLButtonElement>('.comment-on-file')?.click();

      await expect.poll(() => measureDistance(card)).toBeCloseTo(0, 0);
      await expect.element(screen.getByLabelText('Comment')).toHaveFocus();
    });

    it('is not possible in an ended review', async () => {
      const { screen } = await renderCard(createClient(), { ended: true });
      await expect.element(screen.getByText('old two')).toBeVisible();

      const button = screen.getByRole('button', { name: 'Comment', exact: true });

      await expect.element(button).not.toBeInTheDocument();
    });

    it('waits until a viewed file is open again', async () => {
      const { screen } = await renderCard(createClient([createFile({ viewed: true })]));

      const button = screen.getByRole('button', { name: 'Comment', exact: true });

      await expect.element(button).toBeDisabled();
    });
  });

  it.each(['logo.png', 'plan.pdf'])('has no Diff and File to choose from for %s', async (path) => {
    const getFileBytes = (): Promise<FileBytesResponse> =>
      Promise.resolve({ oldBytes: null, newBytes: null });
    const diff = createDiff({ path, binary: true });
    const getFileDiff = (): Promise<FileDiffResponse> => Promise.resolve(diff);
    const client = createClient([createFile({ path })], { getFileDiff, getFileBytes });
    const { screen } = await renderCard(client);

    await expect.element(screen.getByText(/cannot be shown/)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Diff' })).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'File' })).not.toBeInTheDocument();
  });

  it('offers a preview of a Markdown file', async () => {
    const onChangeMode = vi.fn();
    const client = createClient([createFile({ path: 'a.md' })]);
    const { screen } = await renderCard(client, { onChangeMode });

    await screen.getByRole('button', { name: 'Preview' }).click();

    expect(onChangeMode).toHaveBeenCalledWith('a.md', 'preview');
  });

  it('offers no preview of a deleted Markdown file', async () => {
    const client = createClient([createFile({ path: 'a.md', status: 'deleted' })]);
    const { screen } = await renderCard(client);

    await expect.element(screen.getByRole('button', { name: 'Preview' })).toBeDisabled();
  });

  it('offers no preview of other files', async () => {
    const { screen } = await renderCard(createClient());

    await expect.element(screen.getByRole('button', { name: 'Diff' })).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Preview' })).not.toBeInTheDocument();
  });
});
