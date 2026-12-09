import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import { TreeResizer } from '../../../src/tree/tree-resizer.js';
import { DEFAULT_TREE_WIDTH } from '../../../src/tree/tree-width.js';
import '../../../src/styles/tree.css';

function renderResizer(onResize = vi.fn()): Promise<RenderResult> {
  return render(
    <div style={{ display: 'flex', height: 200 }}>
      <div style={{ width: 300 }} />
      <TreeResizer width={300} onResize={onResize} />
      <div data-testid="drop" style={{ position: 'fixed', left: 500, top: 0, width: 2 }}>
        .
      </div>
    </div>,
  );
}

describe('TreeResizer', () => {
  it('tells the current width and its limits', async () => {
    const screen = await renderResizer();
    const separator = screen.getByRole('separator', { name: 'File list width' });

    await expect.element(separator).toHaveAttribute('aria-valuenow', '300');
    await expect.element(separator).toHaveAttribute('aria-valuemin', '180');
    await expect.element(separator).toHaveAttribute('aria-valuemax', '700');
  });

  it.each([
    ['{ArrowLeft}', 280],
    ['{ArrowRight}', 320],
  ])('resizes with %s', async (key, width) => {
    const onResize = vi.fn();
    const screen = await renderResizer(onResize);
    screen.getByRole('separator').element().focus();

    await userEvent.keyboard(key);

    expect(onResize).toHaveBeenCalledExactlyOnceWith(width);
  });

  it('ignores other keys', async () => {
    const onResize = vi.fn();
    const screen = await renderResizer(onResize);
    screen.getByRole('separator').element().focus();

    await userEvent.keyboard('{ArrowUp}');

    expect(onResize).not.toHaveBeenCalled();
  });

  it('goes back to the default width on double-click', async () => {
    const onResize = vi.fn();
    const screen = await renderResizer(onResize);

    await screen.getByRole('separator').dblClick();

    expect(onResize).toHaveBeenCalledWith(DEFAULT_TREE_WIDTH);
  });

  it('follows the pointer while dragging', async () => {
    const onResize = vi.fn();
    const screen = await renderResizer(onResize);

    await screen.getByRole('separator').dropTo(screen.getByTestId('drop'));

    expect(onResize).toHaveBeenLastCalledWith(501);
  });
});
