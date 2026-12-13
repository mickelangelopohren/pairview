import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AddressFile } from '../../../src/page/address-file.js';
import { findRunningPage } from '../../../src/page/find-running-page.js';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const OTHER_PAGE = 3001;

function openAddressFile(path: string): AddressFile {
  return new AddressFile(path, OTHER_PAGE);
}

describe('findRunningPage', () => {
  it('finds the page that is running', async () => {
    const app = await TestApp.start();

    const page = await findRunningPage(openAddressFile(app.addressPath));

    expect(page).toEqual({ origin: app.origin, token: app.token });
  });

  it('finds nothing when no page wrote its address', async () => {
    const path = join(createTempFolder(), 'address.json');

    expect(await findRunningPage(openAddressFile(path))).toBeNull();
  });

  it('finds nothing when the page stopped without removing its address', async () => {
    const app = await TestApp.start();
    const path = join(createTempFolder(), 'address.json');
    openAddressFile(path).write({ origin: app.origin, token: app.token });
    await app.stop();

    expect(await findRunningPage(openAddressFile(path))).toBeNull();
  });

  it('finds nothing when the page there does not take the token', async () => {
    const app = await TestApp.start();
    const path = join(createTempFolder(), 'address.json');
    openAddressFile(path).write({ origin: app.origin, token: 'old-token' });

    expect(await findRunningPage(openAddressFile(path))).toBeNull();
  });
});
