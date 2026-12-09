import { describe, expect, it, vi } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { ClientError } from '../../../src/client/client-error.js';
import { FolderPicker } from '../../../src/start/folder-picker.js';

async function openForm(onChange: (folder: string) => Promise<void>): Promise<RenderResult> {
  const screen = await render(<FolderPicker folder="/projects" onChange={onChange} />);
  await screen.getByRole('button', { name: 'Change folder' }).click();

  return screen;
}

describe('FolderPicker', () => {
  it('shows the current folder', async () => {
    const screen = await render(<FolderPicker folder="/projects" onChange={vi.fn()} />);

    await expect.element(screen.getByText('Scanning /projects')).toBeVisible();
  });

  it('starts from the current folder, ready for typing', async () => {
    const screen = await openForm(vi.fn());
    const field = screen.getByLabelText('Folder with your projects');

    await expect.element(field).toHaveValue('/projects');
    await expect.element(field).toHaveFocus();
  });

  it('changes the folder and closes', async () => {
    const onChange = vi.fn(() => Promise.resolve());
    const screen = await openForm(onChange);

    await screen.getByLabelText('Folder with your projects').fill('/work');
    await screen.getByRole('button', { name: 'Use this folder' }).click();

    await expect.element(screen.getByRole('button', { name: 'Change folder' })).toBeVisible();
    expect(onChange).toHaveBeenCalledExactlyOnceWith('/work');
  });

  it('stays open and says why when the folder is refused', async () => {
    const screen = await openForm(() => Promise.reject(new ClientError('It does not exist.')));

    await screen.getByLabelText('Folder with your projects').fill('/nope');
    await screen.getByRole('button', { name: 'Use this folder' }).click();

    await expect.element(screen.getByText('It does not exist.')).toBeVisible();
    await expect.element(screen.getByLabelText('Folder with your projects')).toHaveValue('/nope');
  });

  it('does not accept an empty folder', async () => {
    const onChange = vi.fn(() => Promise.resolve());
    const screen = await openForm(onChange);

    await screen.getByLabelText('Folder with your projects').fill('');
    await screen.getByRole('button', { name: 'Use this folder' }).click();

    expect(onChange).not.toHaveBeenCalled();
  });

  it('forgets what was typed when cancelled', async () => {
    const onChange = vi.fn(() => Promise.resolve());
    const screen = await openForm(onChange);

    await screen.getByLabelText('Folder with your projects').fill('/work');
    await screen.getByRole('button', { name: 'Cancel' }).click();
    await screen.getByRole('button', { name: 'Change folder' }).click();

    const field = screen.getByLabelText('Folder with your projects');
    await expect.element(field).toHaveValue('/projects');
    expect(onChange).not.toHaveBeenCalled();
  });
});
