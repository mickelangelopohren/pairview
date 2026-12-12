import type { OpenReviewBody } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import { cleanup, render, type RenderResult } from 'vitest-browser-react';
import { App } from '../../src/app.js';
import { ClientError } from '../../src/client/client-error.js';
import type { ReviewClient } from '../../src/client/review-client.js';
import { createFakeClient } from '../support/fakes/fake-review-client.js';
import { PROJECTS, SHOP_REFS } from '../support/fixtures/project-fixtures.js';

const LINKED_TARGET = Object.freeze({
  repoId: 'blog-id',
  projectName: 'blog',
  baseRef: 'trunk',
  headRef: 'draft',
});

const openReview = vi.fn((target: OpenReviewBody) => {
  const message = `${target.headRef} cannot be compared.`;

  return Promise.reject(new ClientError(message));
});

// The review never opens here: these tests are only about moving between pages. The review page
// shows which head it tried to open.
function renderApp(
  linkedReviewId: string | null = null,
  changes: Partial<ReviewClient> = {},
): Promise<RenderResult> {
  const client = createFakeClient({
    getProjectsFolder: () => Promise.resolve({ path: '/projects' }),
    listProjects: () => Promise.resolve(PROJECTS),
    listRefs: () => Promise.resolve(SHOP_REFS),
    findReviewTarget: () => Promise.resolve(LINKED_TARGET),
    openReview,
    ...changes,
  });

  return render(<App client={client} linkedReviewId={linkedReviewId} />);
}

async function startReview(): Promise<RenderResult> {
  const screen = await renderApp();
  await screen.getByRole('button', { name: 'Start review' }).click();
  await expect.element(screen.getByText('feature/cart cannot be compared.')).toBeVisible();

  return screen;
}

describe('App', () => {
  it('begins at the start page', async () => {
    const screen = await renderApp();

    await expect.element(screen.getByRole('heading', { name: 'Start a review' })).toBeVisible();
  });

  it('continues the same review after a reload', async () => {
    await startReview();

    await cleanup();
    const screen = await renderApp();

    await expect.element(screen.getByText('feature/cart cannot be compared.')).toBeVisible();
  });

  it('goes back to the start page, also after a reload', async () => {
    const screen = await startReview();

    await screen.getByRole('button', { name: 'Choose another project or branch' }).click();
    await expect.element(screen.getByRole('heading', { name: 'Start a review' })).toBeVisible();
    await cleanup();
    const reloaded = await renderApp();

    await expect.element(reloaded.getByRole('heading', { name: 'Start a review' })).toBeVisible();
  });

  it('opens the review the address links to', async () => {
    const screen = await renderApp('review-1');

    await expect.element(screen.getByText('draft cannot be compared.')).toBeVisible();
    expect(openReview).toHaveBeenCalledWith({
      repoId: 'blog-id',
      baseRef: 'trunk',
      headRef: 'draft',
    });
  });

  it('opens the linked review in place of the one open before, also after a reload', async () => {
    await startReview();
    await cleanup();

    await renderApp('review-1');
    await cleanup();
    const reloaded = await renderApp();

    await expect.element(reloaded.getByText('draft cannot be compared.')).toBeVisible();
  });

  it('goes to the start page from a link that cannot open', async () => {
    await startReview();
    await cleanup();
    const failure = new ClientError('The review does not exist.');
    const findReviewTarget = (): Promise<never> => Promise.reject(failure);

    const screen = await renderApp('missing', { findReviewTarget });
    await screen.getByRole('button', { name: 'Start another review' }).click();

    await expect.element(screen.getByRole('heading', { name: 'Start a review' })).toBeVisible();
  });

  it.each(['dark', 'dimmed', 'light'])('applies the %s theme', async (theme) => {
    localStorage.setItem('pairview-settings', JSON.stringify({ theme }));

    await renderApp();

    expect(document.documentElement.dataset.theme).toBe(theme);
  });
});
