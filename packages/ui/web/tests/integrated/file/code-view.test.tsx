import type { ReviewResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { SAME_WORD_HIGHLIGHT } from '../../../src/code/highlight-same-word.js';
import { loadHighlighter } from '../../../src/highlight/highlighter.js';
import { PLAIN_TEXT } from '../../../src/highlight/languages.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createComment, createDiff, createReview } from '../../support/fixtures/review-fixtures.js';
import {
  getNumberCell,
  getPlusButton,
  getRow,
  renderCodeView,
} from '../../support/helpers/render-code-view.js';
import type { SessionScreen } from '../../support/helpers/render-with-session.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

type Side = 'old' | 'new';

const answerWithReview = (): Promise<ReviewResponse> => Promise.resolve(createReview());

async function clickPlus(side: Side, line: number): Promise<void> {
  await userEvent.hover(getRow(side, line));
  await userEvent.click(getPlusButton(side, line));
}

async function dragPlus(from: number, to: number): Promise<void> {
  await userEvent.hover(getRow('new', from));
  await userEvent.dragAndDrop(
    page.elementLocator(getPlusButton('new', from)),
    page.elementLocator(getNumberCell('new', to)),
  );
}

async function writeComment({ screen }: SessionScreen, body: string): Promise<void> {
  await screen.getByLabelText('Comment').fill(body);
  await screen.getByRole('button', { name: 'Add comment' }).click();
}

function createAddingClient(addComment: ReviewClient['addComment']): ReviewClient {
  return createFakeClient({ addComment });
}

function selectWord(row: HTMLElement, word: string): void {
  const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);

  for (let node = walker.nextNode(); node instanceof Text; node = walker.nextNode()) {
    const start = node.data.indexOf(word);

    if (start !== -1) {
      document.getSelection()?.setBaseAndExtent(node, start, node, start + word.length);

      return;
    }
  }

  throw new Error(`"${word}" is not in the row`);
}

function readChange(line: number): string | undefined {
  return getNumberCell('new', line).dataset.change;
}

describe('CodeView', () => {
  it('shows the changed lines', async () => {
    const { screen } = await renderCodeView();

    await expect.element(screen.getByText('old two')).toBeVisible();
    await expect.element(screen.getByText('three')).toBeVisible();
    await expect.element(screen.getByText('four')).not.toBeInTheDocument();
  });

  it('shows the whole file', async () => {
    const { screen } = await renderCodeView({ mode: 'file' });

    await expect.element(screen.getByText('four')).toBeVisible();
    await expect.element(screen.getByText('old two')).not.toBeInTheDocument();
  });

  it('cannot comment on an ended review', async () => {
    const { screen } = await renderCodeView({ ended: true });
    await expect.element(screen.getByText('three')).toBeVisible();

    expect(document.querySelector('.diff-add-widget')).toBeNull();
  });

  it('opens a comment on the line whose + was clicked', async () => {
    const { screen } = await renderCodeView();

    await clickPlus('new', 2);

    await expect.element(screen.getByText('Line 2')).toBeVisible();
    await expect.element(screen.getByLabelText('Comment')).toHaveFocus();
  });

  it('adds a comment on a line of the new version', async () => {
    const addComment = vi.fn(answerWithReview);
    const rendered = await renderCodeView({ client: createAddingClient(addComment) });
    await clickPlus('new', 2);

    await writeComment(rendered, 'Why?');

    await expect.element(rendered.screen.getByLabelText('Comment')).not.toBeInTheDocument();
    expect(addComment).toHaveBeenCalledExactlyOnceWith('review-1', {
      roundId: 'round-1',
      path: 'a.ts',
      side: 'new',
      line: 2,
      codeLines: ['two'],
      body: 'Why?',
    });
  });

  it('adds a comment on a removed line', async () => {
    const addComment = vi.fn(answerWithReview);
    const rendered = await renderCodeView({ client: createAddingClient(addComment) });
    await clickPlus('old', 2);

    await writeComment(rendered, 'Why remove it?');

    expect(addComment).toHaveBeenCalledWith(
      'review-1',
      expect.objectContaining({ side: 'old', line: 2, codeLines: ['old two'] }),
    );
  });

  it('adds a comment on several lines dragged over', async () => {
    const addComment = vi.fn(answerWithReview);
    const rendered = await renderCodeView({
      client: createAddingClient(addComment),
      mode: 'file',
    });
    await dragPlus(1, 3);
    await expect.element(rendered.screen.getByText('Lines 1 to 3')).toBeVisible();

    await writeComment(rendered, 'Too long');

    expect(addComment).toHaveBeenCalledWith(
      'review-1',
      expect.objectContaining({ side: 'new', line: 1, codeLines: ['one', 'two', 'three'] }),
    );
  });

  it('takes the lines in order when dragged upwards', async () => {
    const addComment = vi.fn(answerWithReview);
    const rendered = await renderCodeView({
      client: createAddingClient(addComment),
      mode: 'file',
    });
    await dragPlus(4, 2);

    await writeComment(rendered, 'Too long');

    expect(addComment).toHaveBeenCalledWith(
      'review-1',
      expect.objectContaining({ line: 2, codeLines: ['two', 'three', 'four'] }),
    );
  });

  it('opens the comment under the last line when dragged upwards', async () => {
    const { screen } = await renderCodeView({ mode: 'file' });

    await dragPlus(4, 2);
    await expect.element(screen.getByLabelText('Comment')).toBeVisible();

    expect(getRow('new', 4).nextElementSibling?.querySelector('textarea')).not.toBeNull();
  });

  it('keeps the + on the first and last lines dragged over', async () => {
    await renderCodeView({ mode: 'file' });

    await dragPlus(1, 3);
    await waitForFrames();

    const marked = [1, 2, 3].map((line) => getNumberCell('new', line).dataset.rangeEnd);
    expect(marked).toEqual(['true', undefined, 'true']);
  });

  it('closes the comment without saving', async () => {
    const addComment = vi.fn(answerWithReview);
    const { screen } = await renderCodeView({ client: createAddingClient(addComment) });
    await clickPlus('new', 2);

    await screen.getByRole('button', { name: 'Cancel' }).click();

    await expect.element(screen.getByLabelText('Comment')).not.toBeInTheDocument();
    expect(addComment).not.toHaveBeenCalled();
  });

  it('keeps the comment open when it cannot be added', async () => {
    const refuse = (): Promise<never> => Promise.reject(new ClientError('Refused.'));
    const rendered = await renderCodeView({ client: createAddingClient(refuse) });
    await clickPlus('new', 2);

    await writeComment(rendered, 'Why?');

    await expect.poll(() => rendered.session.getState().error).toBe('Refused.');
    await expect.element(rendered.screen.getByLabelText('Comment')).toHaveValue('Why?');
  });

  it('shows comments under their line', async () => {
    const comment = createComment({ body: 'Is this needed?' });
    const comments = { oldFile: {}, newFile: { 2: { data: [comment], fromLine: 2 } } };
    const { screen } = await renderCodeView({ comments });

    await expect.element(screen.getByText('Is this needed?')).toBeVisible();
    const commentTop = screen.getByText('Is this needed?').element().getBoundingClientRect().top;
    expect(commentTop).toBeGreaterThan(getRow('new', 2).getBoundingClientRect().bottom - 1);
    expect(commentTop).toBeLessThan(getRow('new', 3).getBoundingClientRect().top);
  });

  it('marks the changed lines when showing the whole file', async () => {
    const diff = createDiff({
      hunks: [
        {
          lines: [
            { kind: 'context', oldLine: 1, newLine: 1, text: 'one' },
            { kind: 'removed', oldLine: 2, text: 'old two' },
            { kind: 'added', newLine: 2, text: 'two' },
            { kind: 'context', oldLine: 3, newLine: 3, text: 'three' },
            { kind: 'added', newLine: 4, text: 'four' },
          ],
        },
      ],
    });
    await renderCodeView({ diff, mode: 'file' });

    await expect.poll(() => readChange(2)).toBe('changed');
    expect(readChange(4)).toBe('added');
    expect(readChange(1)).toBeUndefined();
    expect(readChange(3)).toBeUndefined();
  });

  it('marks no lines in the diff, which already shows them', async () => {
    await renderCodeView();
    await waitForFrames();

    expect(readChange(2)).toBeUndefined();
  });

  it('marks no lines of a new file, where every line is new', async () => {
    await renderCodeView({ diff: createDiff({ status: 'added' }), mode: 'file' });
    await waitForFrames();

    expect(readChange(2)).toBeUndefined();
  });

  it('draws the indentation guides', async () => {
    const newLines = ['if (a) {', '  b();', '}'];
    const diff = createDiff({ hunks: [], oldLines: newLines, newLines });
    await renderCodeView({ diff, mode: 'file' });

    const cell = getRow('new', 2).querySelector<HTMLElement>('td.diff-line-content');
    await expect.poll(() => cell?.style.getPropertyValue('--indent')).toBe('2');
  });

  it('highlights the other uses of the selected word', async () => {
    const newLines = ['const total = 1;', 'return total;'];
    const diff = createDiff({ hunks: [], oldLines: newLines, newLines });
    await renderCodeView({ diff, mode: 'file' });

    selectWord(getRow('new', 1), 'total');

    await expect.poll(() => CSS.highlights.get(SAME_WORD_HIGHLIGHT)?.size).toBe(2);
  });

  it('colors the code', async () => {
    const highlighter = await loadHighlighter('typescript');
    const newLines = ['const x = 1;'];
    const diff = createDiff({ hunks: [], oldLines: newLines, newLines });
    const { screen } = await renderCodeView({ diff, mode: 'file', highlighter });

    const keyword = screen.getByText('const', { exact: true });
    await expect
      .element(keyword)
      .toHaveAttribute('style', expect.stringContaining('--diff-view-dark'));
  });

  it('colors the new version of a file whose old version was already shown', async () => {
    const highlighter = await loadHighlighter('typescript');
    const oldLines = ['const shown = 1;'];
    const newLines = ['let changed = 2;'];
    const before = createDiff({ status: 'added', hunks: [], oldLines: [], newLines: oldLines });
    const lines = [
      { kind: 'removed', oldLine: 1, text: 'const shown = 1;' },
      { kind: 'added', newLine: 1, text: 'let changed = 2;' },
    ] as const;
    const after = createDiff({ hunks: [{ lines }], oldLines, newLines });
    const first = await renderCodeView({ diff: before, mode: 'file', highlighter });
    await expect.element(first.screen.getByText('const', { exact: true })).toBeVisible();
    await first.screen.unmount();

    const { screen } = await renderCodeView({ diff: after, highlighter });

    await expect.element(screen.getByText('let', { exact: true })).toBeVisible();
  });

  it('shows a plain text file with its own highlighter, not with highlight.js', async () => {
    const highlighter = await loadHighlighter(PLAIN_TEXT);
    const newLines = ['just words'];
    const diff = createDiff({ path: 'notes.txt', hunks: [], oldLines: newLines, newLines });
    const { screen } = await renderCodeView({ diff, mode: 'file', highlighter });

    await expect.element(screen.getByText('just words')).toBeVisible();
    const view = document.querySelector('[data-component="git-diff-view"]');
    expect(view?.getAttribute('data-highlighter')).toBe(highlighter.name);
  });
});
