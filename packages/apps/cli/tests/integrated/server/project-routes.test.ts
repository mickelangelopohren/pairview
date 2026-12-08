import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('project routes', () => {
  it('lists the projects in the root folder', async () => {
    const app = await TestApp.start();

    const projects = await app.callOk('GET', '/projects');

    const repoId = expect.any(String) as string;
    expect(projects).toEqual([{ repoId, name: 'shop', path: app.project.path }]);
  });

  it('lists the branches of a project', async () => {
    const app = await TestApp.start();
    const repoId = await app.findRepoId();

    const refs = await app.callOk('GET', `/projects/${repoId}/refs`);

    expect(refs).toMatchObject({ localBranches: ['feature', 'main'], currentBranch: 'feature' });
  });

  it('never accepts a path instead of a project id', async () => {
    const app = await TestApp.start();
    const repoId = encodeURIComponent(app.project.path);

    const response = await app.call('GET', `/projects/${repoId}/refs`);

    expect(response).toMatchObject({ status: 404, body: { code: 'project-not-found' } });
  });
});
