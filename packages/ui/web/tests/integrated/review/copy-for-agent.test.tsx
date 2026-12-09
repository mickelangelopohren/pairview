import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { CopyForAgent } from '../../../src/review/copy-for-agent.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import {
  renderWithSession,
  type SessionScreen,
} from '../../support/helpers/render-with-session.js';
import '../../../src/styles/base.css';

const SHOW_COPIED_MS = 2000;

function renderButton(client: ReviewClient): Promise<SessionScreen> {
  return renderWithSession(client, () => <CopyForAgent />);
}

describe('CopyForAgent', () => {
  it('copies the review written for the agent', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { screen } = await renderButton(createFakeClient());

    await screen.getByRole('button', { name: 'Copy for agent' }).click();

    await expect.element(screen.getByRole('button', { name: 'Copied ✓' })).toBeVisible();
    expect(writeText).toHaveBeenCalledExactlyOnceWith('# Review round 1');
  });

  it('goes back to its name after a moment', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { screen } = await renderButton(createFakeClient());

    await screen.getByRole('button', { name: 'Copy for agent' }).click();
    await expect.element(screen.getByRole('button', { name: 'Copied ✓' })).toBeVisible();

    await expect
      .element(screen.getByRole('button', { name: 'Copy for agent' }), {
        timeout: SHOW_COPIED_MS * 2,
      })
      .toBeVisible();
  });

  it('keeps its width while it says it copied', async () => {
    vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { screen } = await renderButton(createFakeClient());
    const button = screen.getByRole('button', { name: 'Copy for agent' }).element();
    const width = button.getBoundingClientRect().width;

    await userEvent.click(button);
    await expect.element(screen.getByRole('button', { name: 'Copied ✓' })).toBeVisible();

    expect(button.getBoundingClientRect().width).toBe(width);
  });

  it('says why the review could not be copied', async () => {
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const exportForAgent = (): Promise<never> =>
      Promise.reject(new ClientError('The review is gone.'));
    const { screen, session } = await renderButton(createFakeClient({ exportForAgent }));

    await screen.getByRole('button', { name: 'Copy for agent' }).click();

    await expect.poll(() => session.getState().error).toBe('The review is gone.');
    await expect.element(screen.getByRole('button', { name: 'Copy for agent' })).toBeVisible();
    expect(writeText).not.toHaveBeenCalled();
  });
});
