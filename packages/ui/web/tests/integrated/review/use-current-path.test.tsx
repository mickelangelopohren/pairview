import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { useCurrentPath } from '../../../src/review/use-current-path.js';
import {
  CARD_HEIGHT,
  FILE_PATHS,
  getPane,
  renderFilesPane,
} from '../../support/helpers/render-files-pane.js';

const TREE_ITEM_HEIGHT = 40;

function CurrentFileList(): ReactElement {
  const currentPath = useCurrentPath(FILE_PATHS);

  return (
    <nav aria-label="Changed files" style={{ height: TREE_ITEM_HEIGHT, overflow: 'auto' }}>
      {FILE_PATHS.map((path) => (
        <button
          key={path}
          type="button"
          className="tree-file"
          aria-current={path === currentPath}
          style={{ display: 'block', height: TREE_ITEM_HEIGHT }}
        >
          {path}
        </button>
      ))}
    </nav>
  );
}

function getTree(): HTMLElement {
  const tree = document.querySelector('nav');

  if (tree === null) throw new Error('There is no tree');

  return tree;
}

describe('useCurrentPath', () => {
  it('starts at the first file', async () => {
    const screen = await renderFilesPane({ children: <CurrentFileList /> });

    await expect
      .element(screen.getByRole('button', { name: 'a.ts' }))
      .toHaveAttribute('aria-current', 'true');
  });

  it('follows the file at the top of the pane while it scrolls', async () => {
    const screen = await renderFilesPane({ children: <CurrentFileList /> });

    getPane().scrollTop = CARD_HEIGHT * 2;

    await expect
      .element(screen.getByRole('button', { name: 'c.ts' }))
      .toHaveAttribute('aria-current', 'true');
    await expect
      .element(screen.getByRole('button', { name: 'a.ts' }))
      .toHaveAttribute('aria-current', 'false');
  });

  it('scrolls the list to show the current file', async () => {
    await renderFilesPane({ children: <CurrentFileList /> });

    getPane().scrollTop = CARD_HEIGHT * 2;

    await expect.poll(() => getTree().scrollTop).toBe(TREE_ITEM_HEIGHT * 2);
  });
});
