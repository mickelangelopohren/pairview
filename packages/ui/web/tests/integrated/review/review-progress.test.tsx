import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ReviewProgress } from '../../../src/review/review-progress.js';
import '../../../src/styles/base.css';
import '../../../src/styles/review.css';

describe('ReviewProgress', () => {
  it('opens the next unviewed file', async () => {
    const onOpenNext = vi.fn();
    const screen = await render(
      <ReviewProgress viewedCount={1} fileCount={3} onOpenNext={onOpenNext} />,
    );

    await screen.getByRole('button', { name: /1 of 3 viewed/ }).click();

    expect(onOpenNext).toHaveBeenCalledOnce();
  });

  it('says when every file was viewed, with nothing left to open', async () => {
    const screen = await render(
      <ReviewProgress viewedCount={3} fileCount={3} onOpenNext={vi.fn()} />,
    );

    await expect.element(screen.getByText('All 3 viewed')).toBeVisible();
    await expect.element(screen.getByRole('button')).not.toBeInTheDocument();
  });

  it('stays as wide when the last file is viewed', async () => {
    const screen = await render(
      <div style={{ display: 'flex' }}>
        <ReviewProgress viewedCount={42} fileCount={43} onOpenNext={vi.fn()} />
        <ReviewProgress viewedCount={43} fileCount={43} onOpenNext={vi.fn()} />
      </div>,
    );
    const cards = [...screen.container.querySelectorAll('.review-progress')];
    const [before = 0, after = 0] = cards.map((card) => card.getBoundingClientRect().width);

    // Less than a pixel: on macOS 43 is a third of a pixel wider than 42, which no one sees.
    expect(before).toBeGreaterThan(0);
    expect(Math.abs(after - before)).toBeLessThan(1);
  });

  it('has nothing to open when there are no files', async () => {
    const screen = await render(
      <ReviewProgress viewedCount={0} fileCount={0} onOpenNext={vi.fn()} />,
    );

    await expect.element(screen.getByRole('button')).toBeDisabled();
    await expect.element(screen.getByText(/^All/)).not.toBeInTheDocument();
  });
});
