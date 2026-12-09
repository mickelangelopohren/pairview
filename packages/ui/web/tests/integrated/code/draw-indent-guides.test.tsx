import { describe, expect, it } from 'vitest';
import { drawIndentGuides } from '../../../src/code/draw-indent-guides.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

const LINES = Object.freeze(['if (a) {', '    b();', '', '    c();', '}']);

// Rows shaped like git-diff-view's, with only the code.
function addRows(box: HTMLTableElement, lines: readonly string[], textClass: string): void {
  for (const line of lines) {
    const row = box.insertRow();
    row.className = 'diff-line';
    const cell = row.insertCell();
    cell.className = 'diff-line-content';
    const text = document.createElement('span');
    text.className = textClass;
    text.textContent = line;
    cell.append(text);
  }
}

function createBox(lines: readonly string[], textClass = 'diff-line-content-raw'): HTMLElement {
  const box = document.createElement('table');
  document.body.append(box);
  addRows(box, lines, textClass);

  return box;
}

function readStyle(box: HTMLElement, property: string): readonly string[] {
  const cells = [...box.querySelectorAll<HTMLElement>('td.diff-line-content')];

  return cells.map((cell) => cell.style.getPropertyValue(property));
}

describe('drawIndentGuides', () => {
  it('gives each line its indentation', async () => {
    const box = createBox(LINES);

    drawIndentGuides(box, LINES);
    await waitForFrames();

    expect(readStyle(box, '--indent')).toEqual(['0', '4', '4', '4', '0']);
  });

  it('gives each line the indentation step of the file', async () => {
    const box = createBox(LINES);

    drawIndentGuides(box, LINES);
    await waitForFrames();

    expect(new Set(readStyle(box, '--indent-step'))).toEqual(new Set(['4']));
  });

  it('reads highlighted code too', async () => {
    const box = createBox(LINES, 'diff-line-syntax-raw');

    drawIndentGuides(box, LINES);
    await waitForFrames();

    expect(readStyle(box, '--indent')).toEqual(['0', '4', '4', '4', '0']);
  });
});
