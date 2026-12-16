import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('listProjects', () => {
  it('lists the projects found in the root folder', async () => {
    const app = new TestApp();
    const projects = [
      { name: 'shop', path: '/projects/shop', lastEditedAt: null, hasChanges: false },
    ];
    app.git.projectsByRoot.set('/projects', projects);

    expect(await app.listProjects('/projects')).toEqual({ ok: true, value: projects });
  });

  it('rejects a root folder that does not exist', async () => {
    expect(await new TestApp().listProjects('/unknown')).toEqual({
      ok: false,
      error: 'root-not-found',
    });
  });
});
