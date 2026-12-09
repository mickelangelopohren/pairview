import { getFilesPane } from '../review/files-pane.js';

const NUMBER_CELL = '.diff-line-num';
const PLUS_BUTTON = '.diff-add-widget-wrapper';
const LINE_NUMBER = '[data-line-new-num], [data-line-old-num]';
const LEFT_BUTTON = 0;
const SCROLL_ZONE = 60;
const SCROLL_STEP = 12;
const SCROLL_INTERVAL_MS = 30;

// git-diff-view selects lines only while the mouse is over their numbers. This also lets a drag
// start on the + and go anywhere on the page.
export function startSelecting(event: MouseEvent, box: HTMLElement): void {
  const { target } = event;

  if (event.button !== LEFT_BUTTON || !(target instanceof Element)) return;

  const plusButton = target.closest(PLUS_BUTTON);

  if (plusButton !== null) {
    event.preventDefault();
    event.stopPropagation();
    followMouse(box);
    pressLineNumber(plusButton);
  } else if (target.closest(NUMBER_CELL) !== null) {
    followMouse(box);
  }
}

function pressLineNumber(plusButton: Element): void {
  const lineNumber = plusButton.closest('tr')?.querySelector(LINE_NUMBER);

  lineNumber?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
}

function followMouse(box: HTMLElement): void {
  const listeners = new AbortController();
  const { signal } = listeners;
  let mouseY: number | null = null;

  const scrolling = setInterval(() => {
    if (mouseY !== null && scrollNearEdge(mouseY)) selectLineAt(mouseY, box);
  }, SCROLL_INTERVAL_MS);

  function move(event: MouseEvent): void {
    mouseY = event.clientY;
    selectLineAt(mouseY, box);
  }

  function stop(): void {
    clearInterval(scrolling);
    listeners.abort();
    document.body.classList.remove('selecting-lines');
  }

  document.body.classList.add('selecting-lines');
  document.addEventListener('mousemove', move, { signal });
  document.addEventListener('mouseup', stop, { signal });
}

function selectLineAt(y: number, box: HTMLElement): void {
  const numbers = box.querySelector(NUMBER_CELL);

  if (numbers === null) return;

  const insideNumbers = numbers.getBoundingClientRect().left + 4;
  const cell = document.elementFromPoint(insideNumbers, y)?.closest(NUMBER_CELL) ?? null;

  if (box.contains(cell)) cell?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
}

function scrollNearEdge(y: number): boolean {
  const pane = getFilesPane();

  if (pane === null) return false;

  const { top, bottom } = pane.getBoundingClientRect();
  const isNearTop = y < top + SCROLL_ZONE;
  const isNearBottom = y > bottom - SCROLL_ZONE;

  if (isNearTop) pane.scrollBy(0, -SCROLL_STEP);
  if (isNearBottom) pane.scrollBy(0, SCROLL_STEP);

  return isNearTop || isNearBottom;
}
