import { describe, expect, it, onTestFinished, vi } from 'vitest';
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

  it('hides the details of an unexpected failure, and logs them', async () => {
    const failure = new Error('secret detail');
    const listProjects = vi.fn().mockRejectedValue(failure);
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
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

    const origin = await server.listen('127.0.0.1', 0);
    onTestFinished(() => server.close());

    const response = await fetch(`${origin}/api/projects`, {
      headers: { authorization: 'Bearer token' },
    });
    const body = await response.text();

    expect(response.status).toBe(500);
    expect(JSON.parse(body)).toMatchObject({ code: 'internal-error' });
    expect(body).not.toContain('secret detail');
    expect(logError).toHaveBeenCalledWith(failure);
  });
});
