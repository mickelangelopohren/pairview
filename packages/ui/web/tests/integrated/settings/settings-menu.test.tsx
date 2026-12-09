import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import { SettingsMenu } from '../../../src/settings/settings-menu.js';
import type { Settings } from '../../../src/settings/settings.js';

const SETTINGS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  compactDiff: false,
  compactFile: true,
});

async function openMenu(onChange = vi.fn()): Promise<RenderResult> {
  const screen = await render(
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <SettingsMenu settings={SETTINGS} onChange={onChange} />
    </div>,
  );
  await screen.getByRole('button', { name: 'Settings' }).click();

  return screen;
}

function getMenu({ container }: RenderResult): HTMLElement {
  const menu = container.querySelector<HTMLElement>('.menu');

  if (menu === null) throw new Error('There is no menu');

  return menu;
}

describe('SettingsMenu', () => {
  it('is closed until its button is clicked', async () => {
    const screen = await render(<SettingsMenu settings={SETTINGS} onChange={vi.fn()} />);

    await expect.element(getMenu(screen)).not.toBeVisible();
  });

  it('closes with Escape', async () => {
    const screen = await openMenu();
    await expect.element(getMenu(screen)).toBeVisible();

    await userEvent.keyboard('{Escape}');

    await expect.element(getMenu(screen)).not.toBeVisible();
  });

  it('opens under its button, inside the window', async () => {
    const screen = await openMenu();
    const button = screen.getByRole('button', { name: 'Settings' }).element();
    const menuBox = getMenu(screen).getBoundingClientRect();

    expect(menuBox.top).toBeGreaterThanOrEqual(button.getBoundingClientRect().bottom);
    expect(menuBox.right).toBeLessThanOrEqual(window.innerWidth);
  });

  it('shows the current settings', async () => {
    const screen = await openMenu();

    await expect
      .element(screen.getByRole('combobox', { name: 'Theme', exact: true }))
      .toHaveValue('dark');
    await expect
      .element(screen.getByRole('combobox', { name: 'Code theme', exact: true }))
      .toHaveValue('match');
    await expect.element(screen.getByLabelText('Compact lines in Diff')).not.toBeChecked();
    await expect.element(screen.getByLabelText('Compact lines in File')).toBeChecked();
  });

  it('changes the theme', async () => {
    const onChange = vi.fn();
    const screen = await openMenu(onChange);

    await screen.getByRole('combobox', { name: 'Theme', exact: true }).selectOptions('Light');

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ theme: 'light' });
  });

  it('changes the code theme', async () => {
    const onChange = vi.fn();
    const screen = await openMenu(onChange);

    await screen
      .getByRole('combobox', { name: 'Code theme', exact: true })
      .selectOptions('Dark dimmed');

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ codeTheme: 'dimmed' });
  });

  it.each([
    ['Compact lines in Diff', { compactDiff: true }],
    ['Compact lines in File', { compactFile: false }],
  ])('changes "%s"', async (label, change) => {
    const onChange = vi.fn();
    const screen = await openMenu(onChange);

    await screen.getByLabelText(label).click();

    expect(onChange).toHaveBeenCalledExactlyOnceWith(change);
  });
});
