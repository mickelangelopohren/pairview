import { describe, expect, it } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';

const ASKS_ALWAYS = Object.freeze({
  askBeforeEnding: true,
  askBeforeEndingWithUnsentComments: true,
});

describe('settings routes', () => {
  it('asks before ending a review, with or without unsent comments, by default', async () => {
    const app = await TestApp.start();

    const settings = await app.callOk('GET', '/settings');

    expect(settings).toEqual(ASKS_ALWAYS);
  });

  it('changes one setting, remembers it and keeps the other', async () => {
    const app = await TestApp.start();
    const changed = { ...ASKS_ALWAYS, askBeforeEnding: false };

    expect(await app.callOk('PUT', '/settings', { askBeforeEnding: false })).toEqual(changed);
    expect(await app.callOk('GET', '/settings')).toEqual(changed);
  });

  it.each([{ askBeforeEnding: 'false' }, { askBeforeEnding: false, theme: 'dark' }, {}])(
    'refuses settings it does not know: %j',
    async (change) => {
      const app = await TestApp.start();

      const response = await app.call('PUT', '/settings', change);

      expect(response).toMatchObject({ status: 400 });
    },
  );
});
