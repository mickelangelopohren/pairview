import type { FileDiffResponse } from '@pairview/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import { userEvent } from 'vitest/browser';
import type { FileComment } from '../../../src/file/file-source.js';
import { MarkdownPreview } from '../../../src/preview/markdown-preview.js';
import { ReviewEndedContext } from '../../../src/review/review-ended-context.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import {
  createComment,
  createDiff,
  createReview,
  createWholeFileComment,
} from '../../support/fixtures/review-fixtures.js';
import { renderWithSession } from '../../support/helpers/render-with-session.js';
import '../../../src/styles/base.css';
import '../../../src/styles/preview.css';

interface PreviewOptions {
  readonly comments?: readonly FileComment[];
  readonly ended?: boolean;
}

const addComment = vi.fn(() => Promise.resolve(createReview()));

function createMarkdownDiff(newLines: readonly string[]): FileDiffResponse {
  return createDiff({ path: 'a.md', status: 'added', newLines, oldLines: [], hunks: [] });
}

async function renderPreview(
  newLines: readonly string[],
  { comments = [], ended = false }: PreviewOptions = {},
): Promise<RenderResult> {
  const diff = createMarkdownDiff(newLines);
  const { screen } = await renderWithSession(createFakeClient({ addComment }), () => (
    <ReviewEndedContext value={ended}>
      <MarkdownPreview diff={diff} comments={comments} theme="dark" />
    </ReviewEndedContext>
  ));

  return screen;
}

async function openForm(screen: RenderResult, lines: string): Promise<void> {
  const button = screen.getByRole('button', { name: `Comment on ${lines}`, exact: true });

  await button.click();
}

async function writeComment(screen: RenderResult, lines: string): Promise<void> {
  await openForm(screen, lines);
  await screen.getByLabelText('Comment', { exact: true }).fill('Why?');
  await screen.getByRole('button', { name: 'Add comment' }).click();
}

// What is on the page right before the comment.
function findTextBefore({ container }: RenderResult): string | undefined {
  const place = container.querySelector('.row-comments, .block-comments');

  return place?.previousElementSibling?.textContent.trim();
}

beforeEach(() => {
  addComment.mockClear();
});

describe('writing a comment on a block', () => {
  it.each([
    ['a heading', ['# Title', '', 'Text'], 'line 1', 1, ['# Title']],
    ['a paragraph', ['# Title', '', 'One', 'two', '', 'End'], 'lines 3 to 4', 3, ['One', 'two']],
    ['a list item', ['- One', '- Two', '  - Three'], 'line 2', 2, ['- Two']],
    ['an item that holds paragraphs', ['- One', '', '  Two'], 'line 3', 3, ['  Two']],
    ['a table row', ['| A |', '| - |', '| b |'], 'line 3', 3, ['| b |']],
    ['a quote', ['> One'], 'line 1', 1, ['> One']],
    ['a line of code', ['```ts', 'x', 'y', '```'], 'line 3', 3, ['y']],
    ['indented code', ['Text', '', '    x', '    y'], 'line 4', 4, ['    y']],
    ['code in a list', ['- ```', '  x', '  ```'], 'line 2', 2, ['  x']],
    ['code that never ends', ['```', 'x', 'y'], 'line 3', 3, ['y']],
    ['settings', ['---', 'a: 1', '---', 'x'], 'line 2', 2, ['a: 1']],
    ['an HTML code block', ['<pre><b>x</b></pre>'], 'line 1', 1, ['<pre><b>x</b></pre>']],
    ['HTML', ['<div>', '', 'Text', '', '</div>'], 'line 3', 3, ['Text']],
  ])('saves the lines of %s', async (_, newLines, lines, line, codeLines) => {
    const screen = await renderPreview(newLines);

    await writeComment(screen, lines);

    const comment = { path: 'a.md', side: 'new', line, codeLines, body: 'Why?' };
    expect(addComment).toHaveBeenCalledWith('review-1', { ...comment, roundId: 'round-1' });
  });

  it('closes the form when the comment is saved', async () => {
    const screen = await renderPreview(['Text']);

    await writeComment(screen, 'line 1');

    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
  });

  it('closes the form on Cancel', async () => {
    const screen = await renderPreview(['Text']);
    await openForm(screen, 'line 1');

    await screen.getByRole('button', { name: 'Cancel' }).click();

    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
  });

  it('opens one form at a time', async () => {
    const screen = await renderPreview(['One', '', 'Two']);
    await openForm(screen, 'line 1');

    await openForm(screen, 'line 3');

    expect(screen.getByRole('textbox').elements()).toHaveLength(1);
    expect(findTextBefore(screen)).toBe('Two');
  });

  it('asks before another form discards what was written', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const screen = await renderPreview(['One', '', 'Two']);
    await openForm(screen, 'line 1');
    await screen.getByRole('textbox').fill('Draft');

    await openForm(screen, 'line 3');

    expect(confirm).toHaveBeenCalledOnce();
    await expect.element(screen.getByRole('textbox')).toHaveValue('Draft');
    confirm.mockRestore();
  });

  it('offers one button for the blocks of one line', async () => {
    const screen = await renderPreview(['<p>One</p><p>Two</p>']);

    expect(screen.getByRole('button').elements()).toHaveLength(1);
  });

  it('offers no comments in an ended review', async () => {
    const screen = await renderPreview(['Text'], { ended: true });

    await expect.element(screen.getByText('Text')).toBeVisible();
    await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
  });
});

describe('dragging over blocks', () => {
  const LINES = ['# Title', '', 'One', 'two', '', '- Three', '- Four', '', '| A |', '| - |'];
  const RIGHT_BUTTON = 2;

  function findButton(screen: RenderResult, firstLine: number): HTMLElement {
    const button = screen.container.querySelector<HTMLElement>(
      `[data-first-line="${String(firstLine)}"]`,
    );

    if (button === null) throw new Error(`No block starts at line ${String(firstLine)}`);

    return button;
  }

  function press(button: HTMLElement, mouseButton = 0): void {
    const init = { bubbles: true, cancelable: true, button: mouseButton };
    button.dispatchEvent(new MouseEvent('mousedown', init));
  }

  function dragTo(screen: RenderResult, firstLine: number): void {
    const block = findButton(screen, firstLine).closest('.block, tr');
    const { top = 0, height = 0 } = block?.getBoundingClientRect() ?? {};
    const init = { bubbles: true, clientY: top + height / 2 };
    document.dispatchEvent(new MouseEvent('mousemove', init));
  }

  function release(): void {
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }

  function listSelected({ container }: RenderResult): readonly (string | undefined)[] {
    const buttons = [...container.querySelectorAll<HTMLElement>('[data-selected="true"]')];

    return buttons.map(({ dataset }) => dataset.firstLine);
  }

  it.each([
    ['down', 3, 7],
    ['up', 7, 3],
  ])('comments on every block dragged over, going %s', async (_, from, to) => {
    const screen = await renderPreview(LINES);

    press(findButton(screen, from));
    dragTo(screen, to);
    release();
    await screen.getByRole('textbox').fill('Why?');
    await screen.getByRole('button', { name: 'Add comment' }).click();

    const codeLines = ['One', 'two', '', '- Three', '- Four'];
    expect(addComment).toHaveBeenCalledWith(
      'review-1',
      expect.objectContaining({ line: 3, codeLines }),
    );
  });

  it('opens the form under the last block', async () => {
    const screen = await renderPreview(LINES);

    press(findButton(screen, 1));
    dragTo(screen, 3);
    release();

    await expect.element(screen.getByText('Lines 1 to 4')).toBeVisible();
    expect(findTextBefore(screen)).toBe('One\ntwo');
  });

  it('reaches the rows of a table', async () => {
    const screen = await renderPreview(LINES);

    press(findButton(screen, 7));
    dragTo(screen, 9);
    release();

    await expect.element(screen.getByText('Lines 7 to 9')).toBeVisible();
  });

  it('shows the chosen blocks while dragging, also when it goes back', async () => {
    const screen = await renderPreview(LINES);
    press(findButton(screen, 1));

    dragTo(screen, 6);
    await expect.poll(() => listSelected(screen)).toEqual(['1', '3', '6']);

    dragTo(screen, 3);
    await expect.poll(() => listSelected(screen)).toEqual(['1', '3']);

    release();
  });

  it.each([
    ['a long line of code', ['    ' + 'word '.repeat(80)]],
    ['a long paragraph', ['One<br>two<br>three']],
    ['a list item', ['- One<br>two']],
    ['a table row', ['| One<br>two |', '| - |']],
  ])('can start anywhere on the left of %s', async (_, lines) => {
    const LEFT_OF_BLOCK = 20;
    const screen = await renderPreview(lines);
    const button = findButton(screen, 1);
    const {
      left = 0,
      top = 0,
      bottom = 0,
    } = button.closest('.block, tr')?.getBoundingClientRect() ?? {};

    for (const y of [top + 4, bottom - 4]) {
      expect(document.elementFromPoint(left - LEFT_OF_BLOCK, y)).toBe(button);
    }
  });

  describe('over code', () => {
    const CODE = [
      '```ts',
      'one',
      'two',
      'three',
      '```',
      '',
      'Text',
      '',
      '```',
      'four',
      'five',
      '```',
    ];

    it('chooses some lines of a code block', async () => {
      const screen = await renderPreview(CODE);

      press(findButton(screen, 3));
      dragTo(screen, 4);
      release();

      await expect.element(screen.getByText('Lines 3 to 4')).toBeVisible();
    });

    it('goes on into another code block', async () => {
      const screen = await renderPreview(CODE);
      press(findButton(screen, 3));

      dragTo(screen, 10);

      await expect.poll(() => listSelected(screen)).toEqual(['3', '4', '7', '10']);
      release();
      await expect.element(screen.getByText('Lines 3 to 10')).toBeVisible();
    });

    it('opens the form right under the last line', async () => {
      const screen = await renderPreview(CODE);

      press(findButton(screen, 2));
      dragTo(screen, 3);
      release();

      await expect.element(screen.getByRole('textbox')).toBeVisible();
      expect(findTextBefore(screen)).toBe('two');
    });

    it.each([
      ['a fence', ['```', 'one', 'two', '```']],
      ['a fence that never ends', ['```', 'one', 'two']],
      ['indentation', ['    one', '    two']],
      ['HTML', ['<pre><code>', 'one', 'two', '</code></pre>']],
      ['HTML with the tags apart', ['<pre>', '<code>one', 'two</code></pre>']],
    ])('puts each button beside the line it is about, with %s', async (_, lines) => {
      const screen = await renderPreview(lines);
      const readLine = (text: string): string | undefined => {
        const line = screen.getByText(text, { exact: true }).element().closest('.code-line');

        return line?.querySelector('button')?.dataset.firstLine;
      };

      for (const text of ['one', 'two']) {
        const sourceLine = lines.findIndex((line) => line.includes(text)) + 1;

        expect(readLine(text)).toBe(String(sourceLine));
      }
    });

    it('shows the chosen lines in another color', async () => {
      const screen = await renderPreview(CODE);
      const readColor = (line: number): string => {
        const element = findButton(screen, line).closest('.block');

        return element === null ? '' : getComputedStyle(element).backgroundColor;
      };
      const usualColor = readColor(3);

      press(findButton(screen, 3));

      await expect.poll(() => readColor(3)).not.toBe(usualColor);
      expect(readColor(4)).toBe(usualColor);
      release();
    });
  });

  it('shows no form until the mouse is released', async () => {
    const screen = await renderPreview(LINES);

    press(findButton(screen, 1));
    await expect.poll(() => listSelected(screen)).toEqual(['1']);

    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
    release();
    await expect.element(screen.getByRole('textbox')).toBeVisible();
  });

  it('ignores buttons other than the left one', async () => {
    const screen = await renderPreview(LINES);

    press(findButton(screen, 1), RIGHT_BUTTON);
    release();

    await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
  });

  it('opens the form from the keyboard', async () => {
    const screen = await renderPreview(LINES);
    findButton(screen, 3).focus();

    await userEvent.keyboard('{Enter}');

    await expect.element(screen.getByText('Lines 3 to 4')).toBeVisible();
  });
});

describe('showing comments', () => {
  const LINES = ['# Title', '', 'One', 'two', '', '---', '', '| A |', '| - |', '| b |'];

  function createCommentOn(line: number, codeLines = [LINES[line - 1] ?? '']): FileComment {
    return createComment({ path: 'a.md', line, codeLines });
  }

  it.each([
    ['the block it is about', createCommentOn(3, ['One', 'two']), 'One\ntwo'],
    ['the block that has its last line', createCommentOn(1, LINES.slice(0, 3)), 'One\ntwo'],
    ['the block before a line that shows nothing', createCommentOn(6), 'One\ntwo'],
    ['the row it is about', createCommentOn(10), 'b'],
  ])('shows a comment under %s', async (_, comment, textBefore) => {
    const screen = await renderPreview(LINES, { comments: [comment] });

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(findTextBefore(screen)).toBe(textBefore);
  });

  it('shows the code of a comment on only a part of the block', async () => {
    const screen = await renderPreview(LINES, { comments: [createCommentOn(4)] });

    expect(screen.container.querySelector('.note pre')?.textContent).toBe('two');
  });

  it('does not repeat the text of a comment on the whole block', async () => {
    const comments = [createCommentOn(3, ['One', 'two'])];
    const screen = await renderPreview(LINES, { comments });

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(screen.container.querySelector('.note pre')).toBeNull();
  });

  it.each([
    ['of the old version', { side: 'old' }],
    ['on lines that changed since', { outdated: true }],
  ] as const)('shows comments %s above the preview', async (_, changes) => {
    const comments = [{ ...createCommentOn(3), ...changes }];
    const screen = await renderPreview(LINES, { comments });

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(screen.container.querySelector('.markdown .note')).toBeNull();
  });

  it.each([
    ['its line', 3, 'two'],
    ['the first line, when it is on the ``` above', 1, 'one'],
    ['the last line, when it is on the ``` below', 4, 'two'],
  ])('shows a comment on code under %s', async (_, line, textBefore) => {
    const comments = [createComment({ path: 'a.md', line, codeLines: ['x'] })];
    const screen = await renderPreview(['```', 'one', 'two', '```'], { comments });

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(findTextBefore(screen)).toBe(textBefore);
  });

  it('shows a comment on the whole file above the page', async () => {
    const screen = await renderPreview(['# Title'], { comments: [createWholeFileComment()] });

    await expect.element(screen.getByText('Split this file')).toBeVisible();
    expect(screen.container.querySelector('.markdown .note')).toBeNull();
  });

  it('shows the comments of a file with nothing to read', async () => {
    const comments = [createComment({ path: 'a.md', line: 1, codeLines: ['[a]: b'] })];
    const screen = await renderPreview(['[a]: b'], { comments });

    await expect.element(screen.getByText('Why?')).toBeVisible();
  });
});
