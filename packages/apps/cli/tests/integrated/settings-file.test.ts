import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SettingsFile } from '../../src/settings-file.js';
import { createTempFolder } from '../support/helpers/test-project.js';
import { HAS_PERMISSION_BITS } from '../support/helpers/platform.js';

const OWNER_ONLY_FOLDER = 0o700;
const PERMISSION_BITS = 0o777;

function createSettingsPath(): string {
  return join(createTempFolder(), 'pairview', 'settings.json');
}

describe('SettingsFile', () => {
  it('reads no settings before any was saved', () => {
    const settingsFile = new SettingsFile(createSettingsPath());

    expect(settingsFile.read()).toEqual({});
  });

  it.each(['{', 'null', '[]', '"text"'])('reads damaged settings as none: %s', (text) => {
    const settingsPath = join(createTempFolder(), 'settings.json');
    writeFileSync(settingsPath, text);

    expect(new SettingsFile(settingsPath).read()).toEqual({});
  });

  it('keeps the other settings when it saves one', () => {
    const settingsFile = new SettingsFile(createSettingsPath());

    settingsFile.save({ rootDir: '/projects' });
    settingsFile.save({ askBeforeEnding: false });

    expect(settingsFile.read()).toEqual({
      rootDir: '/projects',
      askBeforeEnding: false,
    });
  });

  it.runIf(HAS_PERMISSION_BITS)('creates its folder, readable only by the owner', () => {
    const settingsPath = createSettingsPath();

    new SettingsFile(settingsPath).save({ rootDir: '/projects' });

    const folderMode = statSync(dirname(settingsPath)).mode & PERMISSION_BITS;
    expect(existsSync(settingsPath)).toBe(true);
    expect(folderMode).toBe(OWNER_ONLY_FOLDER);
  });

  it('replaces damaged settings when it saves one', () => {
    const settingsPath = join(createTempFolder(), 'settings.json');
    writeFileSync(settingsPath, '{');

    new SettingsFile(settingsPath).save({ rootDir: '/projects' });

    const saved: unknown = JSON.parse(readFileSync(settingsPath, 'utf8'));
    expect(saved).toEqual({ rootDir: '/projects' });
  });
});
