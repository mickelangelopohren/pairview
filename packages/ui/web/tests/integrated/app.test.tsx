import { describe, expect, it } from 'vitest';
import { cleanup, render, type RenderResult } from 'vitest-browser-react';
import { App } from '../../src/app.js';
import { ClientError } from '../../src/client/client-error.js';
import { createFakeClient } from '../support/fakes/fake-review-client.js';
import { PROJECTS, SHOP_REFS } from '../support/fixtures/project-fixtures.js';

// The review never opens here: these tests are only about moving between pages.
function renderApp(): Promise<RenderResult> {
  const client = createFakeClient({
    getProjectsFolder: () => Promise.resolve({ path: '/projects' }),
    listProjects: () => Promise.resolve(PROJECTS),
    listRefs: () => Promise.resolve(SHOP_REFS),
    openReview: () => Promise.reject(new ClientError('The branch does not exist.')),
  });

  return render(<App client={client} />);
}

async function startReview(): Promise<RenderResult> {
  const screen = await renderApp();
  await screen.getByRole('button', { name: 'Start review' }).click();
  await expect.element(screen.getByText('The branch does not exist.')).toBeVisible();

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

    await expect.element(screen.getByText('The branch does not exist.')).toBeVisible();
  });

  it('goes back to the start page, also after a reload', async () => {
    const screen = await startReview();

    await screen.getByRole('button', { name: 'Choose another project or branch' }).click();
    await expect.element(screen.getByRole('heading', { name: 'Start a review' })).toBeVisible();
    await cleanup();
    const reloaded = await renderApp();

    await expect.element(reloaded.getByRole('heading', { name: 'Start a review' })).toBeVisible();
  });

  it.each(['dark', 'dimmed', 'light'])('applies the %s theme', async (theme) => {
    localStorage.setItem('pairview-settings', JSON.stringify({ theme }));

    await renderApp();

    expect(document.documentElement.dataset.theme).toBe(theme);
  });
});
