import { useState } from 'react';
import { readSaved, save } from '../common/storage.js';

export const MIN_TREE_WIDTH = 180;
export const MAX_TREE_WIDTH = 700;
export const DEFAULT_TREE_WIDTH = 330;

const STORAGE_KEY = 'pairview-tree-width';

export function useTreeWidth(): readonly [number, (width: number) => void] {
  const [treeWidth, setTreeWidth] = useState(readWidth);

  function resize(width: number): void {
    const newWidth = limit(width);
    setTreeWidth(newWidth);
    save(localStorage, STORAGE_KEY, newWidth);
  }

  return [treeWidth, resize];
}

function readWidth(): number {
  const saved = readSaved(localStorage, STORAGE_KEY);

  return typeof saved === 'number' ? limit(saved) : DEFAULT_TREE_WIDTH;
}

function limit(width: number): number {
  const rounded = Math.round(width);

  return Math.min(MAX_TREE_WIDTH, Math.max(MIN_TREE_WIDTH, rounded));
}
