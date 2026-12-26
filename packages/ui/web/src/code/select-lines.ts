import { followMouse } from './follow-mouse.js';

const NUMBER_CELL = '.diff-line-num';
const PLUS_BUTTON = '.diff-add-widget-wrapper';
const LINE_NUMBER = '[data-line-new-num], [data-line-old-num]';
const LEFT_BUTTON = 0;

// git-diff-view selects lines only while the mouse is over their numbers. This also lets a drag
// start on the + and go anywhere on the page.
export function startSelecting(event: MouseEvent, box: HTMLElement): void {
  const { target } = event;

  if (event.button !== LEFT_BUTTON || !(target instanceof Element)) return;

  const plusButton = target.closest(PLUS_BUTTON);

  if (plusButton !== null) {
    event.preventDefault();
    event.stopPropagation();
    followLines(box);
    pressLineNumber(plusButton);
  } else if (target.closest(NUMBER_CELL) !== null) {
    followLines(box);
  }
}

function pressLineNumber(plusButton: Element): void {
  const lineNumber = plusButton.closest('tr')?.querySelector(LINE_NUMBER);

  lineNumber?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
}

function followLines(box: HTMLElement): void {
  followMouse({
    onMove: (y) => {
      selectLineAt(y, box);
    },
  });
}

function selectLineAt(y: number, box: HTMLElement): void {
  const numbers = box.querySelector(NUMBER_CELL);

  if (numbers === null) return;

  const insideNumbers = numbers.getBoundingClientRect().left + 4;
  const cell = document.elementFromPoint(insideNumbers, y)?.closest(NUMBER_CELL) ?? null;

  if (box.contains(cell)) cell?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
}
