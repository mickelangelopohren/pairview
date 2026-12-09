import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import { SteadyLabel } from '../../../src/common/steady-label.js';
import '../../../src/styles/base.css';

const LABELS = Object.freeze(['Refresh diff', 'Refreshing…'] as const);

type Label = (typeof LABELS)[number];

function LabelledButton({ shown }: { readonly shown: Label }): ReactElement {
  return (
    <button type="button">
      <SteadyLabel labels={LABELS} shown={shown} />
    </button>
  );
}

describe('SteadyLabel', () => {
  it('names the button by the label shown', async () => {
    const screen = await render(<LabelledButton shown="Refreshing…" />);

    await expect
      .element(screen.getByRole('button', { name: 'Refreshing…', exact: true }))
      .toBeVisible();
  });

  it('shows only the label shown', async () => {
    const screen = await render(<LabelledButton shown="Refresh diff" />);

    await expect.element(screen.getByText('Refresh diff')).toBeVisible();
    await expect.element(screen.getByText('Refreshing…')).not.toBeVisible();
  });

  it('keeps the button as wide whichever label is shown', async () => {
    const screen = await render(<LabelledButton shown="Refresh diff" />);
    const button = screen.getByRole('button').element();
    const firstWidth = button.getBoundingClientRect().width;

    await screen.rerender(<LabelledButton shown="Refreshing…" />);

    expect(button.getBoundingClientRect().width).toBe(firstWidth);
  });

  it('keeps the button one line tall', async () => {
    const screen = await render(
      <>
        <LabelledButton shown="Refresh diff" />
        <button type="button">Refresh diff</button>
      </>,
    );
    const [steadyButton, plainButton] = screen.container.querySelectorAll('button');

    expect(steadyButton?.getBoundingClientRect().height).toBe(
      plainButton?.getBoundingClientRect().height,
    );
  });

  it('is as wide as its longest label', async () => {
    const screen = await render(<LabelledButton shown="Refresh diff" />);
    const labels = [...screen.container.querySelectorAll('.steady-label > span')];
    const widths = labels.map((label) => label.getBoundingClientRect().width);
    const steadyLabel = screen.container.querySelector('.steady-label');

    expect(steadyLabel?.getBoundingClientRect().width).toBe(Math.max(...widths));
  });
});
