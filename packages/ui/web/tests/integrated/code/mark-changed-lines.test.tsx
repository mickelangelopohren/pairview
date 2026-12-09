import { describe, expect, it } from 'vitest';
import type { LineChange } from '../../../src/code/changed-lines.js';
import { markChangedLines } from '../../../src/code/mark-changed-lines.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

const CHANGES: ReadonlyMap<number, LineChange> = new Map([
  [2, 'changed'],
  [3, 'added'],
]);

// Rows shaped like git-diff-view's, with only the line numbers.
function addRows(box: HTMLElement, lines: readonly number[]): void {
  for (const line of lines) {
    const row = document.createElement('tr');
    row.innerHTML = `<td class="diff-line-num"><span data-line-new-num="${String(line)}"></span></td>`;
    box.append(row);
  }
}

function createBox(lines: readonly number[]): HTMLElement {
  const box = document.createElement('table');
  document.body.append(box);
  addRows(box, lines);

  return box;
}

function readChange(box: HTMLElement, line: number): string | undefined {
  const number = box.querySelector(`[data-line-new-num="${String(line)}"]`);

  return number?.closest<HTMLElement>('td')?.dataset.change;
}

describe('markChangedLines', () => {
  it('marks the added and changed lines', async () => {
    const box = createBox([1, 2, 3, 4]);

    markChangedLines(box, CHANGES);
    await waitForFrames();

    expect([1, 2, 3, 4].map((line) => readChange(box, line))).toEqual([
      undefined,
      'changed',
      'added',
      undefined,
    ]);
  });

  it('marks lines drawn later', async () => {
    const box = createBox([1]);
    markChangedLines(box, CHANGES);
    await waitForFrames();

    addRows(box, [2, 3]);
    await waitForFrames();

    expect(readChange(box, 2)).toBe('changed');
    expect(readChange(box, 3)).toBe('added');
  });
});
