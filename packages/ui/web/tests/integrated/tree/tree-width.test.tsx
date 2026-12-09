import { describe, expect, it } from 'vitest';
import { act } from 'react';
import { renderHook } from 'vitest-browser-react';
import {
  DEFAULT_TREE_WIDTH,
  MAX_TREE_WIDTH,
  MIN_TREE_WIDTH,
  useTreeWidth,
} from '../../../src/tree/tree-width.js';

const STORAGE_KEY = 'pairview-tree-width';

async function renderWidth(): Promise<{ readonly current: ReturnType<typeof useTreeWidth> }> {
  const { result } = await renderHook(() => useTreeWidth());

  return result;
}

describe('useTreeWidth', () => {
  it('starts at the default width', async () => {
    const result = await renderWidth();

    expect(result.current[0]).toBe(DEFAULT_TREE_WIDTH);
  });

  it('remembers the new width', async () => {
    const result = await renderWidth();

    act(() => {
      result.current[1](400);
    });

    expect(result.current[0]).toBe(400);
    expect(localStorage.getItem(STORAGE_KEY)).toBe('400');
  });

  it('starts at the saved width', async () => {
    localStorage.setItem(STORAGE_KEY, '420');

    const result = await renderWidth();

    expect(result.current[0]).toBe(420);
  });

  it.each([
    ['too narrow', 20, MIN_TREE_WIDTH],
    ['too wide', 5000, MAX_TREE_WIDTH],
    ['between pixels', 250.6, 251],
  ])('fixes a width that is %s', async (_, width, fixedWidth) => {
    const result = await renderWidth();

    act(() => {
      result.current[1](width);
    });

    expect(result.current[0]).toBe(fixedWidth);
  });

  it('fixes a saved width that is out of range', async () => {
    localStorage.setItem(STORAGE_KEY, '5000');

    const result = await renderWidth();

    expect(result.current[0]).toBe(MAX_TREE_WIDTH);
  });

  it('ignores a saved value that is not a width', async () => {
    localStorage.setItem(STORAGE_KEY, '"wide"');

    const result = await renderWidth();

    expect(result.current[0]).toBe(DEFAULT_TREE_WIDTH);
  });
});
