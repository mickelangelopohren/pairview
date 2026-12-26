import type { FileDiffResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import { MarkdownPreview } from '../../../src/preview/markdown-preview.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createDiff } from '../../support/fixtures/review-fixtures.js';
import { renderWithSession } from '../../support/helpers/render-with-session.js';

type Hunk = FileDiffResponse['hunks'][number];

interface PreviewOptions {
  readonly addedLines?: readonly number[];
  readonly changedLines?: readonly number[];
  readonly status?: FileDiffResponse['status'];
}

async function renderPreview(
  newLines: readonly string[],
  options: PreviewOptions = {},
): Promise<RenderResult> {
  const { addedLines = [], changedLines = [], status = 'modified' } = options;
  const added = addedLines.map((line) => createHunk(newLines, line, false));
  const changed = changedLines.map((line) => createHunk(newLines, line, true));
  const diff = createDiff({ path: 'a.md', status, newLines, hunks: [...added, ...changed] });

  const { screen } = await renderWithSession(createFakeClient(), () => (
    <MarkdownPreview diff={diff} comments={[]} theme="dark" />
  ));

  return screen;
}

function createHunk(newLines: readonly string[], newLine: number, replacesLine: boolean): Hunk {
  const text = newLines[newLine - 1] ?? '';
  const added = { kind: 'added', newLine, text } as const;
  const removed = { kind: 'removed', oldLine: newLine, text: 'old' } as const;

  return { lines: replacesLine ? [removed, added] : [added] };
}

function listMarked({ container }: RenderResult): readonly string[] {
  const marked = [...container.querySelectorAll<HTMLElement>('[data-change]')];

  return marked.map(({ dataset, textContent }) => {
    return `${dataset.change ?? ''}: ${textContent.trim()}`;
  });
}

describe('MarkdownPreview', () => {
  it('shows the file as it reads', async () => {
    const screen = await renderPreview([
      '# Title',
      '',
      '- [x] Done',
      '',
      '| Field |',
      '| ----- |',
      '| email |',
    ]);

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
    await expect.element(screen.getByRole('checkbox')).toBeChecked();
    await expect.element(screen.getByRole('cell', { name: /^email/ })).toBeVisible();
  });

  it('shows the settings at the start of a file as code', async () => {
    const screen = await renderPreview(['---', 'name: review', '---', '# Title']);

    expect(screen.container.querySelector('pre')?.textContent.trim()).toBe('name: review');
  });

  describe('marks what changed', () => {
    it('marks new blocks as added and edited ones as changed', async () => {
      const lines = ['# Title', '', 'Same', '', 'New', '', 'Edited'];
      const screen = await renderPreview(lines, { addedLines: [5], changedLines: [7] });

      expect(listMarked(screen)).toEqual(['added: New', 'changed: Edited']);
    });

    it('marks a block with only some new lines as changed', async () => {
      const screen = await renderPreview(['Same', 'New'], { addedLines: [2] });

      expect(listMarked(screen)).toEqual(['changed: Same\nNew']);
    });

    it('marks a list item without the list below it', async () => {
      const screen = await renderPreview(['- Parent', '  - Child'], { changedLines: [1] });

      expect(listMarked(screen)).toEqual(['changed: Parent']);
    });

    it('marks the text after a block in a list item', async () => {
      const lines = ['- Before', '  ```', '  code', '  ```', '  **After** it'];
      const screen = await renderPreview(lines, { addedLines: [5] });

      expect(listMarked(screen)).toEqual(['added: After it']);
    });

    it('marks a list item with a line break by its second line', async () => {
      const lines = ['- **Same**', '  New', '  - Child'];
      const screen = await renderPreview(lines, { addedLines: [2] });

      expect(listMarked(screen)).toEqual(['changed: Same\nNew']);
    });

    it('marks a list item below another without the one above it', async () => {
      const screen = await renderPreview(['- Parent', '  - Child'], { changedLines: [2] });

      expect(listMarked(screen)).toEqual(['changed: Child']);
    });

    it('marks one row of a table', async () => {
      const lines = ['| A |', '| - |', '| b |', '| c |'];
      const screen = await renderPreview(lines, { addedLines: [4] });

      expect(listMarked(screen)).toEqual(['added: c']);
    });

    it('marks a block inside HTML', async () => {
      const lines = ['<details open>', '', 'Same', '', 'New', '', '</details>'];
      const screen = await renderPreview(lines, { addedLines: [5] });

      expect(listMarked(screen)).toEqual(['added: New']);
    });

    it('keeps line numbers right after the settings at the start', async () => {
      const lines = ['---', 'name: a', '---', 'Same', '', 'New'];
      const screen = await renderPreview(lines, { addedLines: [6] });

      expect(listMarked(screen)).toEqual(['added: New']);
    });

    it('marks only the lines of a code block that changed', async () => {
      const lines = ['```', 'same', 'new', 'edited', '```'];
      const screen = await renderPreview(lines, { addedLines: [3], changedLines: [4] });

      expect(listMarked(screen)).toEqual(['added: new', 'changed: edited']);
    });

    it('marks the first line of code when only its language changed', async () => {
      const screen = await renderPreview(['```ts', 'one', 'two', '```'], { changedLines: [1] });

      expect(listMarked(screen)).toEqual(['changed: one']);
    });

    it('marks nothing in a new file', async () => {
      const screen = await renderPreview(['New'], { addedLines: [1], status: 'added' });

      expect(listMarked(screen)).toEqual([]);
    });
  });

  describe('is safe with files from anyone', () => {
    it('runs no code from the file', async () => {
      const screen = await renderPreview([
        '<script>window.name = "attacked"</script>',
        '<img src="x" onerror="window.name = \'attacked\'">',
        '<iframe srcdoc="<script>parent.name = 1</script>"></iframe>',
        '',
        '[Click](javascript:window.name=1)',
        '',
        'Safe',
      ]);

      await expect.element(screen.getByText('Safe')).toBeVisible();
      expect(screen.container.querySelector('script, iframe, [onerror], a')).toBeNull();
      expect(window.name).not.toBe('attacked');
    });

    it('does not let the file change how the page looks', async () => {
      const screen = await renderPreview([
        '<style>body { display: none }</style>',
        '',
        '<div class="toast" id="root" style="position: fixed">Text</div>',
      ]);

      await expect.element(screen.getByText('Text')).toBeVisible();
      expect(screen.container.querySelector('style, [style], .toast, #root')).toBeNull();
    });
  });

  describe('code', () => {
    const COLORED = 'code span[style]';

    it('colors a code block by its language', async () => {
      const screen = await renderPreview(['```ts', 'const x = 1;', '```']);

      await expect.poll(() => screen.container.querySelector(COLORED)).not.toBeNull();
      expect(screen.container.querySelector('pre')?.textContent).toBe('const x = 1;');
    });

    it.each([
      ['a block without a language', ['```', 'const x = 1;', '```']],
      ['a block in an unknown language', ['```nothing', 'const x = 1;', '```']],
      ['code inside a text', ['Use `const x = 1;` here']],
    ])('shows %s without colors', async (_, lines) => {
      const coloredBlock = ['', '```ts', 'let y = 2;', '```'];
      const screen = await renderPreview([...lines, ...coloredBlock]);

      // Colors come later, so the block that gets them says when to look.
      await expect.poll(() => screen.container.querySelector(COLORED)).not.toBeNull();

      const [firstCode] = screen.container.querySelectorAll('code');
      expect(firstCode?.textContent.trim()).toBe('const x = 1;');
      expect(firstCode?.querySelector('span[style]')).toBeNull();
    });
  });

  it('leaves out the text of styles, scripts and page titles', async () => {
    const screen = await renderPreview([
      '<title>Page</title>',
      '<style>',
      'body { display: none }',
      '</style>',
      '<script>start()</script>',
      '',
      'Text <style>p { color: red }</style>',
    ]);

    await expect.element(screen.getByText('Text')).toBeVisible();
    expect(screen.container.textContent.trim()).toBe('Text');
  });

  describe('links and images', () => {
    it('opens web links in another tab', async () => {
      const screen = await renderPreview(['[Site](https://example.com)']);
      const link = screen.getByRole('link', { name: 'Site' });

      await expect.element(link).toHaveAttribute('target', '_blank');
      await expect.element(link).toHaveAttribute('rel', 'noreferrer');
    });

    it.each(['docs/spec.md', '#title', '/etc/passwd'])(
      'does not leave the review for %s',
      async (address) => {
        const screen = await renderPreview([`[Text](${address})`]);

        await expect.element(screen.getByText('Text')).toBeVisible();
        expect(screen.container.querySelector('a')).toBeNull();
        expect(screen.container.querySelector('.local-link')).toHaveAttribute('title', address);
      },
    );

    it('links to an image from the web instead of loading it', async () => {
      const screen = await renderPreview(['![Logo](https://example.com/logo.png)']);
      const link = screen.getByRole('link', { name: 'Image: Logo' });

      await expect.element(link).toHaveAttribute('href', 'https://example.com/logo.png');
      expect(screen.container.querySelector('img')).toBeNull();
    });

    it('shows the address of an image without a description', async () => {
      const screen = await renderPreview(['![](docs/logo.png)']);

      await expect.element(screen.getByText('Image: docs/logo.png')).toBeVisible();
    });

    it('keeps the link around an image', async () => {
      const badge = '[![Build](https://example.com/badge.svg)](https://example.com/build)';
      const screen = await renderPreview([badge]);
      const links = [...screen.container.querySelectorAll('a')];

      expect(links.map((link) => link.href)).toEqual(['https://example.com/build']);
      await expect.element(screen.getByText('Image: Build')).toBeVisible();
    });
  });
});
