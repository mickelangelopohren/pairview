import { followMouse } from '../code/follow-mouse.js';

const ADD_BUTTON = 'button[data-first-line]';
const BLOCK = '.block, tr';

export interface LineRange {
  readonly firstLine: number;
  readonly lastLine: number;
}

interface BlockSelection {
  readonly onChange: (lines: LineRange) => void;
  readonly onFinish: (lines: LineRange) => void;
}

// Selects the block of the button that was pressed, and those the mouse is dragged over.
export function startSelectingBlocks(
  pressedButton: HTMLElement,
  { onChange, onFinish }: BlockSelection,
): void {
  const page = pressedButton.closest('.markdown');
  const start = readLines(pressedButton);
  let selected = start;

  function selectTo(y: number): void {
    const button = page === null ? null : findButtonAt(page, y);

    if (button === null) return;

    const end = readLines(button);
    const firstLine = Math.min(start.firstLine, end.firstLine);
    const lastLine = Math.max(start.lastLine, end.lastLine);

    if (firstLine === selected.firstLine && lastLine === selected.lastLine) return;

    selected = { firstLine, lastLine };
    onChange(selected);
  }

  onChange(start);
  followMouse({
    onMove: selectTo,
    onRelease: () => {
      onFinish(selected);
    },
  });
}

// The button of the last block that starts above this height.
function findButtonAt(page: Element, y: number): HTMLElement | null {
  const buttons = [...page.querySelectorAll<HTMLElement>(ADD_BUTTON)];
  const passed = buttons.filter((button) => measureBlockTop(button) <= y);

  return passed.at(-1) ?? buttons[0] ?? null;
}

function measureBlockTop(button: HTMLElement): number {
  const block = button.closest(BLOCK) ?? button;

  return block.getBoundingClientRect().top;
}

function readLines({ dataset }: HTMLElement): LineRange {
  return { firstLine: Number(dataset.firstLine), lastLine: Number(dataset.lastLine) };
}
