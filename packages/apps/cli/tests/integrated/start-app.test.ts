import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RootFolder } from '../../src/root-folder.js';
import { SettingsFile } from '../../src/settings-file.js';
import { startApp } from '../../src/start-app.js';
import { UserSettings } from '../../src/user-settings.js';
import { TestApp } from '../support/helpers/test-app.js';
import { createTempFolder } from '../support/helpers/test-project.js';

describe('startApp', () => {
  it('listens only on this machine', async () => {
    const app = await TestApp.start();

    expect(new URL(app.origin).hostname).toBe('127.0.0.1');
  });

  it('explains that the port is in use', async () => {
    const running = await TestApp.start();
    const port = Number(new URL(running.origin).port);
    const rootDir = createTempFolder();
    const databasePath = join(rootDir, 'pairview.db');
    const settingsFile = new SettingsFile(join(rootDir, 'settings.json'));

    const starting = startApp({
      rootFolder: RootFolder.open(rootDir, settingsFile),
      userSettings: new UserSettings(settingsFile),
      databasePath,
      port,
      webFolder: '/missing',
    });

    await expect(starting).rejects.toThrow(`Port ${String(port)} is in use`);
  });
});
