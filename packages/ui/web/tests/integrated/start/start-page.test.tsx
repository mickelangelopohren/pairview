import type { ProjectsResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import { ClientError } from '../../../src/client/client-error.js';
import type { ReviewClient } from '../../../src/client/review-client.js';
import { StartPage } from '../../../src/start/start-page.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import { PROJECTS, SHOP_REFS } from '../../support/fixtures/project-fixtures.js';
import { renderWithClient } from '../../support/helpers/render-with-client.js';

const UNREADABLE = 'This folder cannot be read.';

// Holds the folder as the backend does, with no projects outside /projects.
function createFolderClient(changes: Partial<ReviewClient> = {}): ReviewClient {
  let path = '/projects';

  return createFakeClient({
    getProjectsFolder: () => Promise.resolve({ path }),
    changeProjectsFolder: (newPath) => {
      path = newPath;

      return Promise.resolve({ path });
    },
    listProjects: () => Promise.resolve(path === '/projects' ? PROJECTS : []),
    listRefs: () => Promise.resolve(SHOP_REFS),
    ...changes,
  });
}

function renderPage(client: ReviewClient, onStart = vi.fn()): Promise<RenderResult> {
  return renderWithClient(<StartPage onStart={onStart} />, client);
}

async function changeFolder(screen: RenderResult, folder: string): Promise<void> {
  await screen.getByRole('button', { name: 'Change folder' }).click();
  await screen.getByLabelText('Folder with your projects').fill(folder);
  await screen.getByRole('button', { name: 'Use this folder' }).click();
}

describe('StartPage', () => {
  it('lists the projects in the folder', async () => {
    const screen = await renderPage(createFolderClient());

    await expect.element(screen.getByText('Scanning /projects')).toBeVisible();
    await expect
      .element(screen.getByRole('combobox', { name: 'Project', exact: true }))
      .toHaveTextContent('shopblog');
  });

  it('starts the review', async () => {
    const onStart = vi.fn();
    const screen = await renderPage(createFolderClient(), onStart);

    await screen.getByRole('button', { name: 'Start review' }).click();

    expect(onStart).toHaveBeenCalledOnce();
  });

  it('says that it is looking for projects', async () => {
    const { promise } = Promise.withResolvers<ProjectsResponse>();
    const screen = await renderPage(createFolderClient({ listProjects: () => promise }));

    await expect.element(screen.getByText('Looking for projects…')).toBeVisible();
  });

  it('says when the folder has no projects', async () => {
    const screen = await renderPage(createFolderClient());

    await changeFolder(screen, '/empty');

    await expect.element(screen.getByText('There are no git projects here.')).toBeVisible();
    await expect.element(screen.getByText('Scanning /empty')).toBeVisible();
  });

  it('says why Pairview could not be reached', async () => {
    const screen = await renderPage(
      createFolderClient({
        getProjectsFolder: () => Promise.reject(new ClientError('Pairview is not running.')),
      }),
    );

    await expect.element(screen.getByText('Pairview is not running.')).toBeVisible();
    await expect.element(screen.getByText('Looking for projects…')).not.toBeInTheDocument();
  });

  it('keeps the projects when a new folder is refused', async () => {
    const screen = await renderPage(
      createFolderClient({
        changeProjectsFolder: () => Promise.reject(new ClientError(UNREADABLE)),
      }),
    );

    await changeFolder(screen, '/nope');

    await expect.element(screen.getByText(UNREADABLE)).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeEnabled();
  });

  it('clears the error once a folder works', async () => {
    const listProjects = vi.fn(() => Promise.resolve(PROJECTS));
    listProjects.mockRejectedValueOnce(new ClientError(UNREADABLE));
    const screen = await renderPage(createFolderClient({ listProjects }));
    await expect.element(screen.getByText(UNREADABLE)).toBeVisible();

    await changeFolder(screen, '/work');

    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeEnabled();
    await expect.element(screen.getByText(UNREADABLE)).not.toBeInTheDocument();
  });

  it('stops looking when the new folder cannot be searched', async () => {
    const listProjects = vi.fn(() => Promise.resolve(PROJECTS));
    const screen = await renderPage(createFolderClient({ listProjects }));
    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeEnabled();
    listProjects.mockRejectedValueOnce(new ClientError(UNREADABLE));

    await changeFolder(screen, '/work');

    await expect.element(screen.getByText(UNREADABLE)).toBeVisible();
    await expect.element(screen.getByText('Looking for projects…')).not.toBeInTheDocument();
  });
});
