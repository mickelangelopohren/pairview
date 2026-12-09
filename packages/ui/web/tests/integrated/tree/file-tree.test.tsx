import type { ChangedFilesResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { FileTree } from '../../../src/tree/file-tree.js';
import { createFile } from '../../support/fixtures/review-fixtures.js';

const FILES: ChangedFilesResponse = Object.freeze([
  createFile({ path: 'README.md', status: 'modified' }),
  createFile({ path: 'src/cart.ts', status: 'added', viewed: true }),
  createFile({ path: 'src/old.ts', status: 'deleted' }),
  createFile({ path: 'src/ui/button.tsx', status: 'modified' }),
]);

function renderTree(activePath: string | null = null, onOpen = vi.fn()): Promise<RenderResult> {
  return render(<FileTree files={FILES} activePath={activePath} onOpen={onOpen} />);
}

function listNames({ container }: RenderResult): readonly string[] {
  const names = container.querySelectorAll('.tree-name');

  return [...names].map((name) => name.textContent);
}

describe('FileTree', () => {
  it('lists folders before files, each by name', async () => {
    const screen = await renderTree();

    await expect.element(screen.getByText('button.tsx')).toBeVisible();
    expect(listNames(screen)).toEqual([
      'src',
      'ui',
      'button.tsx',
      'cart.ts',
      'old.ts',
      'README.md',
    ]);
  });

  it('shows how each file changed and which were viewed', async () => {
    const screen = await renderTree();

    await expect.element(screen.getByTitle('src/cart.ts')).toHaveTextContent('cart.ts✓ A');
    await expect.element(screen.getByTitle('src/old.ts')).toHaveTextContent('old.tsD');
    await expect.element(screen.getByTitle('README.md')).toHaveTextContent('README.mdM');
  });

  it('opens the clicked file', async () => {
    const onOpen = vi.fn();
    const screen = await renderTree(null, onOpen);

    await screen.getByTitle('src/ui/button.tsx').click();

    expect(onOpen).toHaveBeenCalledExactlyOnceWith('src/ui/button.tsx');
  });

  it('marks the file on screen', async () => {
    const screen = await renderTree('src/cart.ts');

    await expect.element(screen.getByTitle('src/cart.ts')).toHaveAttribute('aria-current', 'true');
    await expect.element(screen.getByTitle('README.md')).toHaveAttribute('aria-current', 'false');
  });

  it('closes and opens a folder', async () => {
    const screen = await renderTree();
    const folder = screen.getByRole('button', { name: 'ui' });

    await folder.click();

    await expect.element(folder).toHaveAttribute('aria-expanded', 'false');
    await expect.element(screen.getByText('button.tsx')).not.toBeInTheDocument();

    await folder.click();

    await expect.element(screen.getByText('button.tsx')).toBeVisible();
  });

  it('finds files by any part of their path, ignoring case', async () => {
    const screen = await renderTree();

    await screen.getByLabelText('Search folders and files').fill('UI/');

    await expect.element(screen.getByText('button.tsx')).toBeVisible();
    expect(listNames(screen)).toEqual(['src', 'ui', 'button.tsx']);
  });

  it('finds files whose path has capital letters', async () => {
    const screen = await renderTree();

    await screen.getByLabelText('Search folders and files').fill('readme');

    await expect.element(screen.getByText('README.md')).toBeVisible();
    expect(listNames(screen)).toEqual(['README.md']);
  });

  it('opens closed folders to show what was found', async () => {
    const screen = await renderTree();
    await screen.getByRole('button', { name: 'src' }).click();

    await screen.getByLabelText('Search folders and files').fill('cart');

    await expect.element(screen.getByText('cart.ts')).toBeVisible();
  });

  it('says when nothing was found', async () => {
    const screen = await renderTree();

    await screen.getByLabelText('Search folders and files').fill('missing');

    await expect.element(screen.getByText('No folder or file has this name.')).toBeVisible();
    expect(listNames(screen)).toEqual([]);
  });

  it('shows every file again when the search is cleared', async () => {
    const screen = await renderTree();
    const search = screen.getByLabelText('Search folders and files');
    await search.fill('cart');

    await search.clear();

    await expect.element(screen.getByText('README.md')).toBeVisible();
    expect(listNames(screen)).toHaveLength(6);
  });
});
