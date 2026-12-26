import type { FileDiffResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { FileBody } from '../../../src/file/file-body.js';
import type { FileComment, FileMode } from '../../../src/file/file-source.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { createComment, createDiff } from '../../support/fixtures/review-fixtures.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';

interface BodyOptions {
  readonly diff?: FileDiffResponse | null;
  readonly comments?: readonly FileComment[];
  readonly error?: string | null;
  readonly expectedRows?: number;
  readonly mode?: FileMode;
}

const LARGE_FILE_ROWS = 3000;
const LOADING = '.file-loading';

function renderBody(options: BodyOptions = {}): Promise<SessionScreen> {
  const { diff = createDiff(), comments = [], error = null, expectedRows = 2 } = options;
  const loaded = diff === null ? null : { diff, comments, highlighter: null };

  return renderWithSession(createFakeClient(), () => (
    <FileBody
      loaded={loaded}
      error={error}
      expectedRows={expectedRows}
      mode={options.mode ?? 'diff'}
      theme="dark"
    />
  ));
}

function createLargeDiff(): FileDiffResponse {
  const lines = Array.from({ length: LARGE_FILE_ROWS + 1 }, (_, index) => ({
    kind: 'added' as const,
    newLine: index + 1,
    text: `line ${String(index + 1)}`,
  }));

  return createDiff({ status: 'added', hunks: [{ lines }], oldLines: [], newLines: [] });
}

function getRows({ screen }: SessionScreen): string | undefined {
  const placeholder = screen.container.querySelector<HTMLElement>(LOADING);

  return placeholder?.style.getPropertyValue('--rows');
}

describe('FileBody', () => {
  it('saves space for the code while it loads', async () => {
    const rendered = await renderBody({ diff: null, expectedRows: 40 });

    expect(getRows(rendered)).toBe('40');
  });

  it('saves no more space than a large file is shown with', async () => {
    const rendered = await renderBody({ diff: null, expectedRows: LARGE_FILE_ROWS * 2 });

    expect(getRows(rendered)).toBe(String(LARGE_FILE_ROWS));
  });

  it('says why the file could not be loaded', async () => {
    const { screen } = await renderBody({ diff: null, error: 'The file is gone.' });

    await expect.element(screen.getByText('The file is gone.')).toBeVisible();
    expect(screen.container.querySelector(LOADING)).toBeNull();
  });

  it('shows the diff', async () => {
    const { screen } = await renderBody();

    await expect.element(screen.getByText('old two')).toBeVisible();
  });

  it('shows the whole file', async () => {
    const { screen } = await renderBody({ mode: 'file' });

    await expect.element(screen.getByText('four')).toBeVisible();
  });

  it('keeps showing the code when loading it again fails', async () => {
    const { screen } = await renderBody({ error: 'The file is gone.' });

    await expect.element(screen.getByText('The file is gone.')).toBeVisible();
    await expect.element(screen.getByText('old two')).toBeVisible();
  });

  it.each<[string, Partial<FileDiffResponse>, FileMode, string]>([
    ['a binary file', { binary: true }, 'diff', 'This is not a text file, so it cannot be shown.'],
    ['an empty file', { newLines: [] }, 'file', 'This file is empty.'],
    ['an empty preview', { newLines: [] }, 'preview', 'This file is empty.'],
    ['an unchanged file', { status: 'unchanged', hunks: [] }, 'diff', 'This file has no changes.'],
    ['a file with no changed lines', { hunks: [] }, 'diff', 'No lines changed in this file.'],
  ])('says why %s shows no code', async (_, changes, mode, message) => {
    const { screen } = await renderBody({ diff: createDiff(changes), mode });

    await expect.element(screen.getByText(message)).toBeVisible();
  });

  it('shows a Markdown file as it reads', async () => {
    const diff = createDiff({ path: 'a.md', newLines: ['# Title'] });
    const { screen } = await renderBody({ diff, mode: 'preview' });

    await expect.element(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
    await expect.element(screen.getByText('old two')).not.toBeInTheDocument();
  });

  it('shows every comment above a preview, with its code', async () => {
    const { screen } = await renderBody({ comments: [createComment()], mode: 'preview' });
    const note = screen.container.querySelector('.note');

    await expect.element(screen.getByText('Why?')).toBeVisible();
    expect(note?.querySelector('pre')?.textContent).toBe('two');
  });

  it('shows the whole file when no lines changed', async () => {
    const { screen } = await renderBody({ diff: createDiff({ hunks: [] }), mode: 'file' });

    await expect.element(screen.getByText('four')).toBeVisible();
  });

  it('keeps the comments of a file that shows no code', async () => {
    const comments = [createComment({ body: 'Is this needed?' })];
    const { screen } = await renderBody({ diff: createDiff({ binary: true }), comments });

    await expect.element(screen.getByText('Is this needed?')).toBeVisible();
  });

  it('shows above the code the comments that have no line in it', async () => {
    const comments = [createComment({ line: 4, codeLines: ['four'], body: 'Off screen' })];
    const { screen } = await renderBody({ comments });

    await expect.element(screen.getByText('Off screen')).toBeVisible();
    await expect.element(screen.getByText('Line 4')).toBeVisible();
  });

  it('asks before showing a large file', async () => {
    const { screen } = await renderBody({ diff: createLargeDiff() });

    await expect
      .element(screen.getByText(/^This file is large and may be slow to show/))
      .toBeVisible();
    await expect.element(screen.getByText('line 1', { exact: true })).not.toBeInTheDocument();
  });

  it('shows a large file when asked', async () => {
    const { screen } = await renderBody({ diff: createLargeDiff() });

    await screen.getByRole('button', { name: 'Show it' }).click();

    await expect.element(screen.getByText('line 1', { exact: true })).toBeVisible();
  });
});
