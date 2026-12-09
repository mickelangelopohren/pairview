import { describe, expect, it } from 'vitest';
import { markRangeEnds } from '../../../src/code/mark-range-ends.js';

const SELECTED = 'diff-multi-select-active';
const LINE_COUNT = 5;

function createBox(): { readonly box: HTMLElement; readonly cells: readonly HTMLElement[] } {
  const box = document.createElement('table');
  document.body.append(box);
  const cells = Array.from({ length: LINE_COUNT }, () => {
    const row = box.insertRow();
    const cell = row.insertCell();
    cell.className = 'diff-line-num';

    return cell;
  });

  return { box, cells };
}

function select(cells: readonly HTMLElement[], selected: readonly number[]): void {
  for (const [index, cell] of cells.entries()) {
    cell.classList.toggle(SELECTED, selected.includes(index));
  }
}

function listMarked(cells: readonly HTMLElement[]): readonly number[] {
  return cells.flatMap((cell, index) => (cell.dataset.rangeEnd === 'true' ? [index] : []));
}

async function settle(): Promise<void> {
  await Promise.resolve();
}

describe('markRangeEnds', () => {
  it('marks the first and last selected lines', async () => {
    const { box, cells } = createBox();
    markRangeEnds(box);

    select(cells, [1, 2, 3]);
    await settle();

    expect(listMarked(cells)).toEqual([1, 3]);
  });

  it('marks a single selected line', async () => {
    const { box, cells } = createBox();
    markRangeEnds(box);

    select(cells, [2]);
    await settle();

    expect(listMarked(cells)).toEqual([2]);
  });

  it('moves the marks when the selection changes', async () => {
    const { box, cells } = createBox();
    markRangeEnds(box);
    select(cells, [0, 1]);
    await settle();

    select(cells, [2, 3, 4]);
    await settle();

    expect(listMarked(cells)).toEqual([2, 4]);
  });

  it('clears the marks when nothing is selected', async () => {
    const { box, cells } = createBox();
    markRangeEnds(box);
    select(cells, [0, 1]);
    await settle();

    select(cells, []);
    await settle();

    expect(listMarked(cells)).toEqual([]);
  });

  it('stops when told to', async () => {
    const { box, cells } = createBox();
    const stop = markRangeEnds(box);

    stop();
    select(cells, [0, 1]);
    await settle();

    expect(listMarked(cells)).toEqual([]);
  });
});
