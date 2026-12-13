import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AddressFile } from '../../src/page/address-file.js';
import { RootFolder } from '../../src/root-folder.js';
import { SettingsFile } from '../../src/settings-file.js';
import { startApp, type AppOptions } from '../../src/start-app.js';
import { UserSettings } from '../../src/user-settings.js';
import { TestApp } from '../support/helpers/test-app.js';
import { createTempFolder } from '../support/helpers/test-project.js';

const ANY_FREE_PORT = 0;

function createAppOptions(port: number): AppOptions {
  const rootDir = createTempFolder();
  const settingsFile = new SettingsFile(join(rootDir, 'settings.json'));

  return {
    rootFolder: RootFolder.open(rootDir, settingsFile),
    userSettings: new UserSettings(settingsFile),
    databasePath: join(rootDir, 'pairview.db'),
    port,
    webFolder: '/missing',
    addressFile: new AddressFile(join(rootDir, 'address.json'), process.pid),
  };
}

describe('startApp', () => {
  it('listens only on this machine', async () => {
    const app = await TestApp.start();

    expect(new URL(app.origin).hostname).toBe('127.0.0.1');
  });

  it('explains that the port is in use', async () => {
    const running = await TestApp.start();
    const port = Number(new URL(running.origin).port);

    const starting = startApp(createAppOptions(port));

    await expect(starting).rejects.toThrow(`Port ${String(port)} is in use`);
  });

  it('writes the address other Pairview processes find it by', async () => {
    const app = await TestApp.start();

    const saved: unknown = JSON.parse(readFileSync(app.addressPath, 'utf8'));

    expect(saved).toEqual({ origin: app.origin, token: app.token, pid: process.pid });
  });

  it('removes its address when it stops', async () => {
    const options = createAppOptions(ANY_FREE_PORT);
    const app = await startApp(options);
    const addressPath = join(options.rootFolder.path, 'address.json');

    await app.close();

    expect(existsSync(addressPath)).toBe(false);
  });
});
