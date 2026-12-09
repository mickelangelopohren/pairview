import { describe, expect, it, vi } from 'vitest';
import { render, type RenderResult } from 'vitest-browser-react';
import { confirmLosingDraft } from '../../../src/review/confirm-losing-draft.js';

function renderNote(initial: string): Promise<RenderResult> {
  return render(
    <div className="note">
      <textarea aria-label="Comment" data-initial={initial} defaultValue={initial} />
    </div>,
  );
}

describe('confirmLosingDraft', () => {
  it('goes on without asking when nothing is being written', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const { container } = await render(<p>No comments</p>);

    expect(confirmLosingDraft(container)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('goes on without asking when a comment was opened but not changed', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    const { container } = await renderNote('Why?');

    expect(confirmLosingDraft(container)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it.each([true, false])('asks before losing a changed comment, and answers %s', async (answer) => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(answer);
    const screen = await renderNote('Why?');
    await screen.getByLabelText('Comment').fill('Why not?');

    expect(confirmLosingDraft(screen.container)).toBe(answer);
    expect(confirm).toHaveBeenCalledExactlyOnceWith('Discard the comment you are writing?');
  });
});
