import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { chooseRootFolder } from '../../src/root-folder.js';
import { createTempFolder } from '../support/helpers/test-project.js';

function createSettingsPath(): string {
  return join(createTempFolder(), 'pairview', 'settings.json');
}

describe('chooseRootFolder', () => {
  it('uses the current folder, without remembering it, when none was chosen', () => {
    const settingsPath = createSettingsPath();

    expect(chooseRootFolder(null, settingsPath)).toBe(process.cwd());
    expect(existsSync(settingsPath)).toBe(false);
  });

  it('remembers the chosen folder', () => {
    const settingsPath = createSettingsPath();
    const folder = createTempFolder();

    chooseRootFolder(folder, settingsPath);

    expect(chooseRootFolder(null, settingsPath)).toBe(folder);
  });

  it('refuses a folder that does not exist and keeps the saved one', () => {
    const settingsPath = createSettingsPath();
    const folder = createTempFolder();
    chooseRootFolder(folder, settingsPath);

    expect(() => chooseRootFolder(join(folder, 'missing'), settingsPath)).toThrow('not a folder');
    expect(chooseRootFolder(null, settingsPath)).toBe(folder);
  });

  it.each(['{', 'null', '{}', '{"rootDir":1}'])('ignores damaged settings: %s', (text) => {
    const settingsPath = join(createTempFolder(), 'settings.json');
    writeFileSync(settingsPath, text);

    expect(chooseRootFolder(null, settingsPath)).toBe(process.cwd());
  });
});
