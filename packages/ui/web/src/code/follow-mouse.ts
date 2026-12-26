import { getFilesPane } from '../review/files-pane.js';

const SCROLL_ZONE = 60;
const SCROLL_STEP = 12;
const SCROLL_INTERVAL_MS = 30;

interface MouseFollower {
  // Called with the mouse's height on the screen, also while the files scroll under it.
  readonly onMove: (y: number) => void;
  readonly onRelease?: () => void;
}

// Follows a drag anywhere on the page until the button is released. Near the top or bottom of the
// files, it scrolls them.
export function followMouse({ onMove, onRelease }: MouseFollower): void {
  const listeners = new AbortController();
  const { signal } = listeners;
  let mouseY: number | null = null;

  const scrolling = setInterval(() => {
    if (mouseY !== null && scrollNearEdge(mouseY)) onMove(mouseY);
  }, SCROLL_INTERVAL_MS);

  function move(event: MouseEvent): void {
    mouseY = event.clientY;
    onMove(mouseY);
  }

  function stop(): void {
    clearInterval(scrolling);
    listeners.abort();
    document.body.classList.remove('selecting-lines');
    onRelease?.();
  }

  document.body.classList.add('selecting-lines');
  document.addEventListener('mousemove', move, { signal });
  document.addEventListener('mouseup', stop, { signal });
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
