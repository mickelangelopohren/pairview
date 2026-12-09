import type { LineChange } from './changed-lines.js';
import { watchRows } from './watch-rows.js';

const NEW_LINE_NUMBERS = 'td.diff-line-num span[data-line-new-num]';

export function markChangedLines(
  box: HTMLElement,
  changes: ReadonlyMap<number, LineChange>,
): () => void {
  return watchRows(box, () => {
    for (const number of box.querySelectorAll<HTMLElement>(NEW_LINE_NUMBERS)) {
      const line = Number(number.dataset.lineNewNum);
      const change = changes.get(line);
      const cell = number.closest('td');

      if (change !== undefined && cell !== null) cell.dataset.change = change;
    }
  });
}
