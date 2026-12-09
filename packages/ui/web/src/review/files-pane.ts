const SETTLE_MS = 1000;
const CURRENT_FILE_TOLERANCE = 8;
const USER_ACTIONS = Object.freeze(['wheel', 'pointerdown', 'keydown', 'touchstart']);
const FILE_CARD = 'section[data-path]';

let stopLastJump: (() => void) | null = null;

// The part of the page that scrolls through the files.
export function getFilesPane(): HTMLElement | null {
  return document.querySelector('main');
}

// The file at the top of the pane.
export function findCurrentPath(): string | null {
  const cards = listCards();
  const passedCards = cards.filter((card) => measureDistance(card) <= CURRENT_FILE_TOLERANCE);
  const current = passedCards.at(-1) ?? cards[0];

  return current?.dataset.path ?? null;
}

// Files grow as they load, which moves the ones below them. This holds the file in place until
// they settle or the user does something.
export function jumpToFile(path: string): void {
  const pane = getFilesPane();
  const card = listCards().find((candidate) => candidate.dataset.path === path);

  if (pane === null || card === undefined) return;

  stopLastJump?.();

  const listeners = new AbortController();
  const end = performance.now() + SETTLE_MS;

  function stop(): void {
    listeners.abort();
  }

  function hold(target: HTMLElement, scroller: HTMLElement): void {
    if (listeners.signal.aborted) return;

    const distance = measureDistance(target);

    if (Math.abs(distance) > 1) scroller.scrollTop += distance;

    if (performance.now() >= end) {
      stop();

      return;
    }

    requestAnimationFrame(() => {
      hold(target, scroller);
    });
  }

  for (const action of USER_ACTIONS) {
    window.addEventListener(action, stop, { capture: true, signal: listeners.signal });
  }

  stopLastJump = stop;
  hold(card, pane);
}

export function measureDistance(card: HTMLElement): number {
  const paneTop = getFilesPane()?.getBoundingClientRect().top ?? 0;

  return card.getBoundingClientRect().top - paneTop;
}

function listCards(): readonly HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(FILE_CARD)];
}
