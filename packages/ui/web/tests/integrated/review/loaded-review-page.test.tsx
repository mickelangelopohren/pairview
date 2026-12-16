import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { RenderResult } from 'vitest-browser-react';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { createFakeBackend, type FakeFile } from '../../support/fakes/fake-review-backend.js';
import { createFakeClient, loadReview } from '../../support/fakes/fake-review-client.js';
import { createEndedReview, createSentReview } from '../../support/fixtures/review-fixtures.js';
import {
  getFileCard,
  measureFromTop,
  renderReviewPage,
  SETTINGS,
} from '../../support/helpers/render-review-page.js';

const LINES_PER_FILE = 40;
const PATHS = Object.freeze(['src/a.ts', 'src/b.ts', 'src/c.ts', 'src/d.ts']);
const TREE_WIDTH_KEY = 'pairview-tree-width';

function createFiles(): readonly FakeFile[] {
  const lines = Array.from({ length: LINES_PER_FILE }, (_, index) => `line ${String(index)}`);

  return PATHS.map((path) => ({ path, lines }));
}

async function renderFiles(client: ReviewClient = createFakeBackend(createFiles()).client) {
  const screen = await renderReviewPage(client);
  await expect.element(screen.getByRole('heading', { name: 'src/a.ts' })).toBeVisible();

  return screen;
}

function readMode(path: string): string | undefined {
  return getFileCard(path).dataset.mode;
}

function readModes(): readonly (string | undefined)[] {
  return PATHS.map(readMode);
}

function getTreeFile(screen: RenderResult, path: string) {
  return screen.getByRole('navigation', { name: 'Changed files' }).getByTitle(path);
}

function getReviewLayout(): HTMLElement {
  const layout = document.querySelector<HTMLElement>('.review');

  if (layout === null) throw new Error('The review is not open');

  return layout;
}

async function showAllFilesAs(screen: RenderResult, mode: 'Diff' | 'File'): Promise<void> {
  await screen.getByRole('button', { name: 'Settings' }).click();
  await screen
    .getByRole('group', { name: 'Show all files as' })
    .getByRole('button', { name: mode })
    .click();
  await userEvent.keyboard('{Escape}');
}

describe('LoadedReviewPage', () => {
  it('says when there are no changes', async () => {
    const screen = await renderReviewPage(createFakeBackend([]).client);

    await expect.element(screen.getByText('There are no changes to review.')).toBeVisible();
  });

  it('says when nothing changed since the last round', async () => {
    const client = createFakeClient({
      openReview: () => Promise.resolve(loadReview(createSentReview())),
      getChangedFiles: () => Promise.resolve([]),
    });
    const screen = await renderReviewPage(client);

    await expect
      .element(
        screen.getByText(
          'Nothing changed since the last round. When the code changes, click Refresh.',
        ),
      )
      .toBeVisible();
  });

  it('does not offer to refresh an ended review with nothing changed', async () => {
    const ended = createEndedReview({ sentRounds: createSentReview().sentRounds });
    const client = createFakeClient({
      openReview: () => Promise.resolve(loadReview(ended)),
      getChangedFiles: () => Promise.resolve([]),
    });
    const screen = await renderReviewPage(client);

    await expect.element(screen.getByText('Nothing changed since the last round.')).toBeVisible();
  });

  it('shows every file as a diff at first', async () => {
    await renderFiles();

    expect(readModes()).toEqual(['diff', 'diff', 'diff', 'diff']);
  });

  it('shows every file whole', async () => {
    const screen = await renderFiles();

    await showAllFilesAs(screen, 'File');

    expect(readModes()).toEqual(['file', 'file', 'file', 'file']);
  });

  it('starts with the mode chosen in an earlier review', async () => {
    const settings = { ...SETTINGS, allFilesMode: 'file' } as const;
    const screen = await renderReviewPage(createFakeBackend(createFiles()).client, { settings });
    await expect.element(screen.getByRole('heading', { name: 'src/a.ts' })).toBeVisible();

    expect(readModes()).toEqual(['file', 'file', 'file', 'file']);
  });

  it('lets one file differ from the others', async () => {
    const screen = await renderFiles();
    await showAllFilesAs(screen, 'File');

    const firstCard = screen.getByRole('group', { name: 'Show as' }).first();
    await firstCard.getByRole('button', { name: 'Diff' }).click();

    expect(readModes()).toEqual(['diff', 'file', 'file', 'file']);
  });

  it('sets every file again when all are changed', async () => {
    const screen = await renderFiles();
    await screen
      .getByRole('group', { name: 'Show as' })
      .first()
      .getByRole('button', { name: 'File' })
      .click();

    await showAllFilesAs(screen, 'File');
    await showAllFilesAs(screen, 'Diff');

    expect(readModes()).toEqual(['diff', 'diff', 'diff', 'diff']);
  });

  it('keeps a deleted file as a diff', async () => {
    const files: readonly FakeFile[] = [
      { path: 'src/a.ts', lines: ['one'] },
      { path: 'src/old.ts', status: 'deleted', lines: ['gone'] },
    ];
    const screen = await renderFiles(createFakeBackend(files).client);

    await showAllFilesAs(screen, 'File');

    expect(readMode('src/a.ts')).toBe('file');
    expect(readMode('src/old.ts')).toBe('diff');
  });

  it('opens the file clicked in the list', async () => {
    const screen = await renderFiles();

    await getTreeFile(screen, 'src/c.ts').click();

    await expect.poll(() => measureFromTop('src/c.ts')).toBeCloseTo(0, 0);
  });

  it('marks in the list the file on screen', async () => {
    const screen = await renderFiles();
    await expect.element(getTreeFile(screen, 'src/a.ts')).toHaveAttribute('aria-current', 'true');

    await getTreeFile(screen, 'src/c.ts').click();

    await expect.element(getTreeFile(screen, 'src/c.ts')).toHaveAttribute('aria-current', 'true');
    await expect.element(getTreeFile(screen, 'src/a.ts')).toHaveAttribute('aria-current', 'false');
  });

  it('goes to the next file not viewed yet, skipping viewed ones', async () => {
    const backend = createFakeBackend(createFiles());
    await backend.client.setViewed('review-1', {
      viewed: true,
      path: 'src/b.ts',
      contentHash: 'hash',
    });
    const screen = await renderFiles(backend.client);

    await screen.getByRole('button', { name: /Next/ }).click();

    await expect.poll(() => measureFromTop('src/c.ts')).toBeCloseTo(0, 0);
  });

  it('applies the line and code settings', async () => {
    const settings = {
      ...SETTINGS,
      theme: 'light',
      compactDiff: true,
      compactFile: false,
    } as const;
    const screen = await renderReviewPage(createFakeBackend(createFiles()).client, { settings });
    await expect.element(screen.getByRole('heading', { name: 'src/a.ts' })).toBeVisible();

    const layout = getReviewLayout();
    expect(layout.dataset.compactDiff).toBe('true');
    expect(layout.dataset.compactFile).toBe('false');
    expect(document.querySelector('main')?.dataset.code).toBe('light');
  });

  it('starts the file list at its saved width', async () => {
    localStorage.setItem(TREE_WIDTH_KEY, '400');

    await renderFiles();

    expect(getReviewLayout().style.getPropertyValue('--tree-width')).toBe('400px');
  });

  it('resizes the file list and remembers its width', async () => {
    const screen = await renderFiles();
    const separator = screen.getByRole('separator', { name: 'File list width' });
    separator.element().focus();

    await userEvent.keyboard('{ArrowRight}');

    expect(getReviewLayout().style.getPropertyValue('--tree-width')).toBe('350px');
    expect(localStorage.getItem(TREE_WIDTH_KEY)).toBe('350');
  });
});
