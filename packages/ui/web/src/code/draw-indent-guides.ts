import { fillBlankIndents, findIndentStep, measureIndent } from './indentation.js';
import { watchRows } from './watch-rows.js';

const CODE_CELLS = 'tr.diff-line > td.diff-line-content';
const CODE_TEXT = '.diff-line-syntax-raw, .diff-line-content-raw';

// The vertical lines that show the indentation, drawn by code.css.
export function drawIndentGuides(box: HTMLElement, lines: readonly string[]): () => void {
  const step = String(findIndentStep(lines));

  return watchRows(box, () => {
    const cells = [...box.querySelectorAll<HTMLElement>(CODE_CELLS)];
    const indents = fillBlankIndents(cells.map(measureCell));

    for (const [index, cell] of cells.entries()) {
      cell.style.setProperty('--indent', String(indents[index] ?? 0));
      cell.style.setProperty('--indent-step', step);
    }
  });
}

function measureCell(cell: HTMLElement): number | null {
  const text = cell.querySelector(CODE_TEXT)?.textContent ?? '';

  return measureIndent(text);
}
