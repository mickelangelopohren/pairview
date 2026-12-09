import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder, TestProject } from '../../support/helpers/test-project.js';

describe('folder routes', () => {
  it('changes the folder where projects are found', async () => {
    const app = await TestApp.start();
    const folder = createTempFolder();
    new TestProject(folder, 'blog');

    expect(await app.callOk('PUT', '/projects-folder', { path: folder })).toEqual({ path: folder });
    expect(await app.callOk('GET', '/projects-folder')).toEqual({ path: folder });
    expect(await app.callOk('GET', '/projects')).toMatchObject([{ name: 'blog' }]);
  });

  it('no longer opens projects of the previous folder', async () => {
    const app = await TestApp.start();
    const repoId = await app.findRepoId();
    await app.callOk('PUT', '/projects-folder', { path: createTempFolder() });

    const response = await app.call('GET', `/projects/${repoId}/refs`);

    expect(response).toMatchObject({ status: 404, body: { code: 'project-not-found' } });
  });

  it('refuses a folder that does not exist', async () => {
    const app = await TestApp.start();

    const response = await app.call('PUT', '/projects-folder', { path: '/missing' });

    expect(response).toMatchObject({ status: 404, body: { code: 'folder-not-found' } });
  });
});
