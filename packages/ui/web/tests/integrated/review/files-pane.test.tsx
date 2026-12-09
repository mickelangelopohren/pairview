import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import {
  findCurrentPath,
  getFilesPane,
  jumpToFile,
  measureDistance,
} from '../../../src/review/files-pane.js';
import {
  CARD_HEIGHT,
  getCard,
  getPane,
  renderFilesPane,
} from '../../support/helpers/render-files-pane.js';

const GROWTH = 250;
const FRAMES_TO_SETTLE = 3;

function scrollPaneTo(top: number): void {
  getPane().scrollTop = top;
}

async function waitForFrames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) {
    await new Promise(requestAnimationFrame);
  }
}

function growCard(path: string): void {
  getCard(path).style.height = `${String(CARD_HEIGHT + GROWTH)}px`;
}

describe('getFilesPane', () => {
  it('finds the part of the page that scrolls through the files', async () => {
    await renderFilesPane();

    expect(getFilesPane()).toBe(getPane());
  });
});

describe('findCurrentPath', () => {
  it('has no file when there are none', async () => {
    await render(<main />);

    expect(findCurrentPath()).toBeNull();
  });

  it('starts at the first file', async () => {
    await renderFilesPane();

    expect(findCurrentPath()).toBe('a.ts');
  });

  it('is the file at the top of the pane', async () => {
    await renderFilesPane();

    scrollPaneTo(CARD_HEIGHT + 100);

    expect(findCurrentPath()).toBe('b.ts');
  });

  it('counts a file that is almost at the top', async () => {
    await renderFilesPane();

    scrollPaneTo(CARD_HEIGHT - 5);

    expect(findCurrentPath()).toBe('b.ts');
  });

  it('does not count a file that is still well below the top', async () => {
    await renderFilesPane();

    scrollPaneTo(CARD_HEIGHT - 20);

    expect(findCurrentPath()).toBe('a.ts');
  });
});

const ANCHORING_CASES = Object.freeze([
  { scrollAnchoring: true, name: 'with scroll anchoring' },
  { scrollAnchoring: false, name: 'without scroll anchoring' },
]);

describe.each(ANCHORING_CASES)('jumpToFile $name', ({ scrollAnchoring }) => {
  it('scrolls the file to the top of the pane', async () => {
    await renderFilesPane({ scrollAnchoring });

    jumpToFile('c.ts');

    await expect.poll(() => measureDistance(getCard('c.ts'))).toBe(0);
  });

  // With anchoring, this also checks that the browser and the code do not both correct the move.
  it('holds the file in place while the files above it grow', async () => {
    await renderFilesPane({ scrollAnchoring });
    jumpToFile('c.ts');
    await expect.poll(() => measureDistance(getCard('c.ts'))).toBe(0);

    growCard('a.ts');
    await waitForFrames(FRAMES_TO_SETTLE);

    expect(measureDistance(getCard('c.ts'))).toBe(0);
  });

  it('does nothing for a file that is not in the pane', async () => {
    await renderFilesPane({ scrollAnchoring });

    jumpToFile('missing.ts');

    expect(getPane().scrollTop).toBe(0);
  });
});

// With anchoring, the browser would hold the file anyway, so only this case shows the code let go.
describe('jumpToFile without scroll anchoring', () => {
  it('lets go when the user scrolls', async () => {
    await renderFilesPane({ scrollAnchoring: false });
    jumpToFile('c.ts');
    await expect.poll(() => measureDistance(getCard('c.ts'))).toBe(0);

    window.dispatchEvent(new WheelEvent('wheel'));
    growCard('a.ts');
    await waitForFrames(FRAMES_TO_SETTLE);

    expect(measureDistance(getCard('c.ts'))).toBe(GROWTH);
  });
});
