import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { Segmented } from '../../../src/common/segmented.js';

const OPTIONS = Object.freeze([
  { value: 'diff', label: 'Diff' },
  { value: 'file', label: 'File' },
  { value: 'other', label: 'Other', disabled: true },
] as const);

describe('Segmented', () => {
  it('shows which option is chosen', async () => {
    const screen = await render(
      <Segmented label="Show as" value="diff" options={OPTIONS} onChange={vi.fn()} />,
    );
    const group = screen.getByRole('group', { name: 'Show as' });

    await expect.element(group.getByText('Diff')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(group.getByText('File')).toHaveAttribute('aria-pressed', 'false');
  });

  it('reports the option that was clicked', async () => {
    const onChange = vi.fn();
    const screen = await render(
      <Segmented label="Show as" value="diff" options={OPTIONS} onChange={onChange} />,
    );

    await screen.getByText('File').click();

    expect(onChange).toHaveBeenCalledExactlyOnceWith('file');
  });

  it('disables options that cannot be chosen', async () => {
    const screen = await render(
      <Segmented label="Show as" value="diff" options={OPTIONS} onChange={vi.fn()} />,
    );

    await expect.element(screen.getByText('Other')).toBeDisabled();
  });
});
