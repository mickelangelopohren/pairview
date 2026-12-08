import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('session token', () => {
  it.each([
    ['no token', {}],
    ['a wrong token', { authorization: 'Bearer wrong' }],
  ])('rejects a call with %s', async (_case, headers: Record<string, string>) => {
    const app = await TestApp.start();

    const response = await fetch(`${app.origin}/api/projects`, { headers });

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'invalid-token' });
  });

  it('is different each time the app starts', async () => {
    const first = await TestApp.start();
    const second = await TestApp.start();

    expect(first.token).not.toBe(second.token);
  });

  it('lets no other website read the answers', async () => {
    const app = await TestApp.start();
    const headers = { authorization: `Bearer ${app.token}`, origin: 'https://example.com' };

    const response = await fetch(`${app.origin}/api/projects`, { headers });

    expect(response.headers.has('access-control-allow-origin')).toBe(false);
  });
});
