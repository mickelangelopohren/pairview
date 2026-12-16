import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import { SettingsMenu } from '../../../src/settings/settings-menu.js';
import type { Settings } from '../../../src/settings/settings.js';
import '../../../src/styles/review.css';

const SETTINGS: Settings = Object.freeze({
  theme: 'dark',
  codeTheme: 'match',
  allFilesMode: 'diff',
  compactDiff: false,
  compactFile: true,
});

const ENDING_SETTINGS = Object.freeze({
  askBeforeEnding: true,
  askBeforeEndingWithUnsentComments: false,
});

interface MenuCallbacks {
  readonly onChange?: () => void;
  readonly onChangeAllFilesMode?: () => void;
  readonly onChangeEndingSettings?: () => void;
}

function Menu(callbacks: MenuCallbacks): ReactElement {
  const {
    onChange = vi.fn(),
    onChangeAllFilesMode = vi.fn(),
    onChangeEndingSettings = vi.fn(),
  } = callbacks;

  return (
    <SettingsMenu
      settings={SETTINGS}
      endingSettings={ENDING_SETTINGS}
      onChange={onChange}
      onChangeAllFilesMode={onChangeAllFilesMode}
      onChangeEndingSettings={onChangeEndingSettings}
    />
  );
}

async function openMenu(callbacks: MenuCallbacks = {}): Promise<RenderResult> {
  const screen = await render(
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <Menu {...callbacks} />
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
    const screen = await render(<Menu />);

    await expect.element(getMenu(screen)).not.toBeVisible();
  });

  it('closes with Escape', async () => {
    const screen = await openMenu();
    await expect.element(getMenu(screen)).toBeVisible();

    await userEvent.keyboard('{Escape}');

    await expect.element(getMenu(screen)).not.toBeVisible();
  });

  it('keeps every checkbox the same size, even beside a long label', async () => {
    const screen = await openMenu();
    const checkboxes = [...getMenu(screen).querySelectorAll('input[type="checkbox"]')];
    const widths = checkboxes.map((checkbox) => checkbox.getBoundingClientRect().width);

    expect(new Set(widths)).toEqual(new Set([16]));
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
    await expect
      .element(screen.getByLabelText('Ask before ending a review', { exact: true }))
      .toBeChecked();
    await expect
      .element(screen.getByLabelText('Ask before ending a review with unsent comments'))
      .not.toBeChecked();
  });

  it('shows every file as a diff or as a whole file', async () => {
    const onChangeAllFilesMode = vi.fn();
    const screen = await openMenu({ onChangeAllFilesMode });
    const modes = screen.getByRole('group', { name: 'Show all files as' });
    await expect
      .element(modes.getByRole('button', { name: 'Diff' }))
      .toHaveAttribute('aria-pressed', 'true');

    await modes.getByRole('button', { name: 'File' }).click();

    expect(onChangeAllFilesMode).toHaveBeenCalledExactlyOnceWith('file');
  });

  it('changes the theme', async () => {
    const onChange = vi.fn();
    const screen = await openMenu({ onChange });

    await screen.getByRole('combobox', { name: 'Theme', exact: true }).selectOptions('Light');

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ theme: 'light' });
  });

  it('changes the code theme', async () => {
    const onChange = vi.fn();
    const screen = await openMenu({ onChange });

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
    const screen = await openMenu({ onChange });

    await screen.getByLabelText(label).click();

    expect(onChange).toHaveBeenCalledExactlyOnceWith(change);
  });

  it.each([
    ['Ask before ending a review', { askBeforeEnding: false }],
    [
      'Ask before ending a review with unsent comments',
      { askBeforeEndingWithUnsentComments: true },
    ],
  ])('changes "%s"', async (label, change) => {
    const onChangeEndingSettings = vi.fn();
    const screen = await openMenu({ onChangeEndingSettings });

    await screen.getByLabelText(label, { exact: true }).click();

    expect(onChangeEndingSettings).toHaveBeenCalledExactlyOnceWith(change);
  });
});
