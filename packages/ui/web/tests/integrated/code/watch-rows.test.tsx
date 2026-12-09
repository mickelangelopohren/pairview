import { describe, expect, it, vi } from 'vitest';
import { watchRows } from '../../../src/code/watch-rows.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

function createBox(): HTMLElement {
  const box = document.createElement('div');
  document.body.append(box);

  return box;
}

function addRow(box: HTMLElement): void {
  box.append(document.createElement('p'));
}

// Changes made together are reported as one, so this makes each change reported on its own.
function reportChanges(): Promise<void> {
  return Promise.resolve();
}

describe('watchRows', () => {
  it('updates once the rows are drawn', async () => {
    const update = vi.fn();

    watchRows(createBox(), update);
    expect(update).not.toHaveBeenCalled();
    await waitForFrames();

    expect(update).toHaveBeenCalledOnce();
  });

  it('updates again when rows change', async () => {
    const update = vi.fn();
    const box = createBox();
    watchRows(box, update);
    await waitForFrames();

    addRow(box);
    await waitForFrames();

    expect(update).toHaveBeenCalledTimes(2);
  });

  it('updates once for many changes in the same frame', async () => {
    const update = vi.fn();
    const box = createBox();
    watchRows(box, update);
    await waitForFrames();

    addRow(box);
    await reportChanges();
    addRow(box);
    await reportChanges();
    addRow(box);
    await waitForFrames();

    expect(update).toHaveBeenCalledTimes(2);
  });

  it('stops when told to', async () => {
    const update = vi.fn();
    const box = createBox();
    const stop = watchRows(box, update);

    stop();
    addRow(box);
    await waitForFrames();

    expect(update).not.toHaveBeenCalled();
  });
});
