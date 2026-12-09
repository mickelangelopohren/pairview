import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import { CommentForm } from '../../../src/file/comment-form.js';

interface FormOptions {
  readonly lastLine?: number;
  readonly initialBody?: string;
  readonly onSave?: (body: string) => Promise<boolean>;
  readonly onCancel?: () => void;
}

const saveSucceeds = (): Promise<boolean> => Promise.resolve(true);

function renderForm(options: FormOptions = {}): Promise<RenderResult> {
  const { lastLine = 3, initialBody = '', onSave = saveSucceeds, onCancel = vi.fn() } = options;

  return render(
    <CommentForm
      firstLine={3}
      lastLine={lastLine}
      action="Add comment"
      initialBody={initialBody}
      onSave={onSave}
      onCancel={onCancel}
    />,
  );
}

describe('CommentForm', () => {
  it('names the commented line', async () => {
    const screen = await renderForm();

    await expect.element(screen.getByText('Line 3')).toBeVisible();
  });

  it('names the first and last of several lines', async () => {
    const screen = await renderForm({ lastLine: 5 });

    await expect.element(screen.getByText('Lines 3 to 5')).toBeVisible();
  });

  it('is ready to type in', async () => {
    const screen = await renderForm();

    await expect.element(screen.getByLabelText('Comment')).toHaveFocus();
  });

  it.each([
    ['empty', ''],
    ['only spaces', '   '],
  ])('cannot save a comment that is %s', async (_, body) => {
    const screen = await renderForm();

    await screen.getByLabelText('Comment').fill(body);

    await expect.element(screen.getByRole('button', { name: 'Add comment' })).toBeDisabled();
  });

  it('saves what was written', async () => {
    const onSave = vi.fn(saveSucceeds);
    const screen = await renderForm({ onSave });
    await screen.getByLabelText('Comment').fill('Why?');

    await screen.getByRole('button', { name: 'Add comment' }).click();

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Why?');
  });

  it('cannot save twice while saving', async () => {
    const { promise } = Promise.withResolvers<boolean>();
    const onSave = vi.fn(() => promise);
    const screen = await renderForm({ onSave });
    await screen.getByLabelText('Comment').fill('Why?');

    await screen.getByRole('button', { name: 'Add comment' }).click();

    await expect.element(screen.getByRole('button', { name: 'Add comment' })).toBeDisabled();
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    expect(onSave).toHaveBeenCalledOnce();
  });

  it('can save again, keeping the text, when saving fails', async () => {
    const screen = await renderForm({ onSave: () => Promise.resolve(false) });
    await screen.getByLabelText('Comment').fill('Why?');

    await screen.getByRole('button', { name: 'Add comment' }).click();

    await expect.element(screen.getByRole('button', { name: 'Add comment' })).toBeEnabled();
    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Why?');
  });

  it.each([
    ['Ctrl+Enter', '{Control>}{Enter}{/Control}'],
    ['Cmd+Enter', '{Meta>}{Enter}{/Meta}'],
  ])('saves with %s', async (_, keys) => {
    const onSave = vi.fn(saveSucceeds);
    const screen = await renderForm({ onSave });
    await screen.getByLabelText('Comment').fill('Why?');

    await userEvent.keyboard(keys);

    expect(onSave).toHaveBeenCalledExactlyOnceWith('Why?');
  });

  it('starts a new line with Enter alone', async () => {
    const onSave = vi.fn(saveSucceeds);
    const screen = await renderForm({ onSave });
    await screen.getByLabelText('Comment').fill('Why?');

    await userEvent.keyboard('{Enter}');

    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Why?\n');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('does not save an empty comment with Ctrl+Enter', async () => {
    const onSave = vi.fn(saveSucceeds);
    const screen = await renderForm({ onSave });
    await expect.element(screen.getByLabelText('Comment')).toHaveFocus();

    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    expect(onSave).not.toHaveBeenCalled();
  });

  it('cancels', async () => {
    const onCancel = vi.fn();
    const screen = await renderForm({ onCancel });

    await screen.getByRole('button', { name: 'Cancel' }).click();

    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('starts with the comment being edited', async () => {
    const screen = await renderForm({ initialBody: 'Why?' });

    await expect.element(screen.getByLabelText('Comment')).toHaveValue('Why?');
  });

  // The unsaved comment check compares the text with this.
  it('remembers the text it started with', async () => {
    const screen = await renderForm({ initialBody: 'Why?' });

    await screen.getByLabelText('Comment').fill('Why not?');

    await expect.element(screen.getByLabelText('Comment')).toHaveAttribute('data-initial', 'Why?');
  });
});
