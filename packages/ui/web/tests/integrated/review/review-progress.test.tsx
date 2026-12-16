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
    const widths = cards.map((card) => Math.round(card.getBoundingClientRect().width));

    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[1]).toBe(widths[0]);
  });

  it('has nothing to open when there are no files', async () => {
    const screen = await render(
      <ReviewProgress viewedCount={0} fileCount={0} onOpenNext={vi.fn()} />,
    );

    await expect.element(screen.getByRole('button')).toBeDisabled();
    await expect.element(screen.getByText(/^All/)).not.toBeInTheDocument();
  });
});
