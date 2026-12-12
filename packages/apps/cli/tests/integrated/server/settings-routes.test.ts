import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

describe('settings routes', () => {
  it('asks before ending a review with unsent comments by default', async () => {
    const app = await TestApp.start();

    const settings = await app.callOk('GET', '/settings');

    expect(settings).toEqual({ askBeforeEndingWithUnsentComments: true });
  });

  it('changes a setting and remembers it', async () => {
    const app = await TestApp.start();
    const change = { askBeforeEndingWithUnsentComments: false };

    expect(await app.callOk('PUT', '/settings', change)).toEqual(change);
    expect(await app.callOk('GET', '/settings')).toEqual(change);
  });

  it.each([
    { askBeforeEndingWithUnsentComments: 'false' },
    { askBeforeEndingWithUnsentComments: false, theme: 'dark' },
    {},
  ])('refuses settings it does not know: %j', async (change) => {
    const app = await TestApp.start();

    const response = await app.call('PUT', '/settings', change);

    expect(response).toMatchObject({ status: 400 });
  });
});
