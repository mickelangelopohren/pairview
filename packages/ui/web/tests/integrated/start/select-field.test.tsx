import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { SelectField } from '../../../src/start/select-field.js';

const OPTIONS = Object.freeze([
  { value: 'a', label: 'First' },
  { value: 'b', label: 'Second' },
]);

describe('SelectField', () => {
  it('reports the value of the chosen option', async () => {
    const onChange = vi.fn();
    const screen = await render(
      <SelectField label="Project" value="a" options={OPTIONS} onChange={onChange} />,
    );

    await screen.getByRole('combobox', { name: 'Project', exact: true }).selectOptions('Second');

    expect(onChange).toHaveBeenCalledExactlyOnceWith('b');
  });

  it('is disabled without options', async () => {
    const screen = await render(
      <SelectField label="Project" value="" options={[]} onChange={vi.fn()} />,
    );

    await expect
      .element(screen.getByRole('combobox', { name: 'Project', exact: true }))
      .toBeDisabled();
  });
});
