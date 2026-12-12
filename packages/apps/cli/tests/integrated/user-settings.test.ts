import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SettingsFile } from '../../src/settings-file.js';
import { UserSettings } from '../../src/user-settings.js';
import { createTempFolder } from '../support/helpers/test-project.js';

function createSettingsFile(): SettingsFile {
  return new SettingsFile(join(createTempFolder(), 'settings.json'));
}

describe('UserSettings', () => {
  it('asks before ending a review with unsent comments by default', () => {
    const userSettings = new UserSettings(createSettingsFile());

    expect(userSettings.read()).toEqual({ askBeforeEndingWithUnsentComments: true });
  });

  it('remembers a change', () => {
    const settingsFile = createSettingsFile();
    new UserSettings(settingsFile).change({ askBeforeEndingWithUnsentComments: false });

    const reopened = new UserSettings(settingsFile);

    expect(reopened.read()).toEqual({ askBeforeEndingWithUnsentComments: false });
  });

  it('uses the default when the saved value is not a yes or no', () => {
    const settingsFile = createSettingsFile();
    settingsFile.save({ askBeforeEndingWithUnsentComments: 'no' });

    const userSettings = new UserSettings(settingsFile);

    expect(userSettings.read()).toEqual({ askBeforeEndingWithUnsentComments: true });
  });

  it('keeps the projects folder when it changes a setting', () => {
    const settingsFile = createSettingsFile();
    settingsFile.save({ rootDir: '/projects' });

    new UserSettings(settingsFile).change({ askBeforeEndingWithUnsentComments: false });

    expect(settingsFile.read()).toMatchObject({ rootDir: '/projects' });
  });
});
