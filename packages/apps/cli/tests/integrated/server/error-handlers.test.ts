import { describe, expect, it, vi } from 'vitest';
import { OpenedReviews } from '../../../src/page/opened-reviews.js';
import { RootFolder } from '../../../src/root-folder.js';
import { SettingsFile } from '../../../src/settings-file.js';
import { createServer } from '../../../src/server/create-server.js';
import type { UseCases } from '../../../src/use-cases.js';
import { UserSettings } from '../../../src/user-settings.js';
import { TestApp } from '../../support/helpers/test-app.js';

describe('errors', () => {
  it.each([
    ['invalid', { baseRef: 'main\0', headRef: 'feature' }, 'baseRef'],
    ['missing', { baseRef: 'main' }, 'headRef'],
    ['unknown', { baseRef: 'main', headRef: 'feature', extra: true }, 'extra'],
    ['of the wrong type', { baseRef: 1, headRef: 'feature' }, 'baseRef'],
  ])('says which field is %s', async (_case, target, field) => {
    const app = await TestApp.start();

    const response = await app.call('POST', '/reviews', { repoId: 'x', ...target });

    const details = [{ field }];
    expect(response).toMatchObject({ status: 400, body: { code: 'invalid-request', details } });
  });

  it('refuses malformed JSON', async () => {
    const app = await TestApp.start();
    const headers = { authorization: `Bearer ${app.token}`, 'content-type': 'application/json' };

    const response = await fetch(`${app.origin}/api/reviews`, {
      method: 'POST',
      headers,
      body: '{',
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'invalid-request' });
  });

  it('reports an unknown address', async () => {
    const app = await TestApp.start();

    const response = await app.call('GET', '/missing');

    expect(response).toMatchObject({ status: 404, body: { code: 'route-not-found' } });
  });

  it('hides the details of an unexpected failure', async () => {
    const listProjects = vi.fn().mockRejectedValue(new Error('secret detail'));
    const useCases = { listProjects } as unknown as UseCases;
    const settingsFile = new SettingsFile('/missing/settings.json');
    const server = createServer({
      rootFolder: RootFolder.open(null, settingsFile),
      userSettings: new UserSettings(settingsFile),
      token: 'token',
      useCases,
      webAssets: new Map(),
      closesWhenReviewsEnd: false,
      openedReviews: new OpenedReviews(),
      hasOpenedReviewActive: () => Promise.resolve(false),
    });

    const response = await server.inject({
      url: '/api/projects',
      headers: { authorization: 'Bearer token' },
    });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ code: 'internal-error' });
    expect(response.body).not.toContain('secret detail');
  });
});
