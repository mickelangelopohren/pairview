import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findRunningPage } from '../../../src/page/find-running-page.js';
import { openPageAddresses } from '../../support/helpers/open-page-addresses.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const KILLED_PAGE = 3002;
const LONG_AFTER = new Date('2100-01-01');

describe('findRunningPage', () => {
  it('finds the page that is running', async () => {
    const app = await TestApp.start();

    const page = await findRunningPage(openPageAddresses(app.pagesFolder));

    expect(page).toEqual({ origin: app.origin, token: app.token });
  });

  it('finds nothing when no page wrote its address', async () => {
    expect(await findRunningPage(openPageAddresses(createTempFolder()))).toBeNull();
  });

  it('finds nothing when the page stopped without removing its address', async () => {
    const app = await TestApp.start();
    const pageAddresses = openPageAddresses(createTempFolder());
    pageAddresses.write({ origin: app.origin, token: app.token });
    await app.stop();

    expect(await findRunningPage(pageAddresses)).toBeNull();
  });

  it('finds nothing when the page there does not take the token', async () => {
    const app = await TestApp.start();
    const pageAddresses = openPageAddresses(createTempFolder());
    pageAddresses.write({ origin: app.origin, token: 'old-token' });

    expect(await findRunningPage(pageAddresses)).toBeNull();
  });

  it('finds an older page when the newest one no longer answers', async () => {
    const killed = await TestApp.start();
    const app = await TestApp.start();
    const left = openPageAddresses(app.pagesFolder, { ownPid: KILLED_PAGE });
    left.write({ origin: killed.origin, token: killed.token });
    const leftPath = join(app.pagesFolder, `${String(KILLED_PAGE)}.json`);
    utimesSync(leftPath, LONG_AFTER, LONG_AFTER);
    await killed.stop();

    const page = await findRunningPage(openPageAddresses(app.pagesFolder));

    expect(page).toEqual({ origin: app.origin, token: app.token });
  });
});
