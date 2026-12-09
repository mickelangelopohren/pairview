import { useRef, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { useNearScreen } from '../../../src/file/use-near-screen.js';
import { waitForFrames } from '../../support/helpers/wait-for-frames.js';

const PANE_HEIGHT = 300;
// Farther below the pane than the hook looks ahead.
const FAR_BELOW = 3000;
const NEAR = 1000;

function Card(): ReactElement {
  const card = useRef<HTMLElement>(null);
  const isNear = useNearScreen(card);

  return <section ref={card}>{isNear ? 'Near' : 'Far'}</section>;
}

function renderFarCard(): Promise<RenderResult> {
  return render(
    <main style={{ height: PANE_HEIGHT, overflow: 'auto' }}>
      <div style={{ height: FAR_BELOW }} />
      <Card />
      <div style={{ height: FAR_BELOW }} />
    </main>,
  );
}

function scrollPaneTo(screen: RenderResult, top: number): void {
  const pane = screen.container.querySelector('main');

  if (pane === null) throw new Error('There is no files pane');

  pane.scrollTop = top;
}

describe('useNearScreen', () => {
  it('is near when the element starts on screen', async () => {
    const screen = await render(
      <main style={{ height: PANE_HEIGHT, overflow: 'auto' }}>
        <Card />
      </main>,
    );

    await expect.element(screen.getByText('Near')).toBeVisible();
  });

  it('is not near while the element is far below the screen', async () => {
    const screen = await renderFarCard();

    await expect.element(screen.getByText('Far')).toBeInTheDocument();
  });

  it('becomes near a while before the element reaches the screen', async () => {
    const screen = await renderFarCard();

    scrollPaneTo(screen, FAR_BELOW - PANE_HEIGHT - NEAR);

    await expect.element(screen.getByText('Near')).toBeInTheDocument();
  });

  it('stays near after the element goes far away again', async () => {
    const screen = await renderFarCard();
    scrollPaneTo(screen, FAR_BELOW);
    await expect.element(screen.getByText('Near')).toBeInTheDocument();

    scrollPaneTo(screen, 0);
    await waitForFrames();

    await expect.element(screen.getByText('Near')).toBeInTheDocument();
  });
});
