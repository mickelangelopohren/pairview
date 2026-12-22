import type { FileDiffResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { createDiff } from '../../support/fixtures/review-fixtures.js';
import {
  getNumberCell,
  getPlusButton,
  getRow,
  renderCodeView,
} from '../../support/helpers/render-code-view.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

const SELECTING = 'selecting-lines';
const RIGHT_BUTTON = 2;
const LONG_FILE_LINES = 200;

function createLongFile(): FileDiffResponse {
  const newLines = Array.from(
    { length: LONG_FILE_LINES },
    (_, index) => `line ${String(index + 1)}`,
  );

  return createDiff({ hunks: [], oldLines: newLines, newLines });
}

function getPane(): HTMLElement {
  const pane = document.querySelector('main');

  if (pane === null) throw new Error('There is no files pane');

  return pane;
}

function pressMouse(target: Element, button = 0): void {
  const { left, top } = target.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, button, clientX: left + 2, clientY: top + 2 };
  target.dispatchEvent(new MouseEvent('mousedown', init));
}

function moveMouseTo(clientY: number): void {
  document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientY }));
}

function releaseMouse(): void {
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

describe('startSelecting', () => {
  it('selects the lines dragged over, starting on a line number', async () => {
    const { screen } = await renderCodeView({ mode: 'file' });

    // The line under the mouse shows a + button, which changes the name its cell is found by. An
    // earlier test can leave the mouse on line 3.
    await userEvent.hover(getRow('new', 1));
    await userEvent.dragAndDrop(
      page.elementLocator(getNumberCell('new', 1)),
      page.elementLocator(getNumberCell('new', 3)),
    );

    await expect.element(screen.getByText('Lines 1 to 3')).toBeVisible();
  });

  it('keeps selecting when the mouse leaves the line numbers', async () => {
    const { screen } = await renderCodeView({ mode: 'file' });
    const codeOfLine3 = getRow('new', 3).querySelector('td.diff-line-content');

    if (codeOfLine3 === null) throw new Error('Line 3 has no code');

    await userEvent.hover(getRow('new', 1));
    await userEvent.dragAndDrop(
      page.elementLocator(getPlusButton('new', 1)),
      page.elementLocator(codeOfLine3),
    );

    await expect.element(screen.getByText('Lines 1 to 3')).toBeVisible();
  });

  it('stops text from being selected while lines are', async () => {
    await renderCodeView({ mode: 'file' });

    pressMouse(getPlusButton('new', 1));

    expect(document.body.classList).toContain(SELECTING);
    releaseMouse();
    expect(document.body.classList).not.toContain(SELECTING);
  });

  it('ignores buttons other than the left one', async () => {
    await renderCodeView({ mode: 'file' });

    pressMouse(getPlusButton('new', 1), RIGHT_BUTTON);

    expect(document.body.classList).not.toContain(SELECTING);
  });

  it('ignores presses on the code', async () => {
    await renderCodeView({ mode: 'file' });
    const code = getRow('new', 1).querySelector('td.diff-line-content');

    if (code === null) throw new Error('Line 1 has no code');

    pressMouse(code);

    expect(document.body.classList).not.toContain(SELECTING);
  });

  it('scrolls down while the mouse is near the bottom of the pane', async () => {
    await renderCodeView({ diff: createLongFile(), mode: 'file' });
    await waitForFrames();
    const pane = getPane();

    pressMouse(getPlusButton('new', 1));
    moveMouseTo(pane.getBoundingClientRect().bottom - 10);
    await waitFor(200);
    releaseMouse();

    expect(pane.scrollTop).toBeGreaterThan(0);
  });

  it('scrolls up while the mouse is near the top of the pane', async () => {
    await renderCodeView({ diff: createLongFile(), mode: 'file' });
    await waitForFrames();
    const pane = getPane();
    pane.scrollTop = 500;

    pressMouse(getNumberCell('new', 40));
    moveMouseTo(pane.getBoundingClientRect().top + 10);
    await waitFor(200);
    releaseMouse();

    expect(pane.scrollTop).toBeLessThan(500);
  });

  it('stops scrolling when the mouse is released', async () => {
    await renderCodeView({ diff: createLongFile(), mode: 'file' });
    await waitForFrames();
    const pane = getPane();
    pressMouse(getPlusButton('new', 1));
    moveMouseTo(pane.getBoundingClientRect().bottom - 10);
    await waitFor(100);

    releaseMouse();
    // Releasing opens the comment form, whose focus may scroll once to show it.
    await waitFor(100);
    const settledAt = pane.scrollTop;
    moveMouseTo(pane.getBoundingClientRect().bottom - 10);
    await waitFor(200);

    expect(pane.scrollTop).toBe(settledAt);
  });
});
