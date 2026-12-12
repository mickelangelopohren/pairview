import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RootFolder } from '../../src/root-folder.js';
import { SettingsFile } from '../../src/settings-file.js';
import { createTempFolder } from '../support/helpers/test-project.js';

function createSettingsPath(): string {
  return join(createTempFolder(), 'pairview', 'settings.json');
}

function openFolder(requestedFolder: string | null, settingsPath: string): string {
  return RootFolder.open(requestedFolder, new SettingsFile(settingsPath)).path;
}

describe('RootFolder', () => {
  it('uses the current folder, without remembering it, when none was chosen', () => {
    const settingsPath = createSettingsPath();

    expect(openFolder(null, settingsPath)).toBe(process.cwd());
    expect(existsSync(settingsPath)).toBe(false);
  });

  it('remembers the chosen folder', () => {
    const settingsPath = createSettingsPath();
    const folder = createTempFolder();

    openFolder(folder, settingsPath);

    expect(openFolder(null, settingsPath)).toBe(folder);
  });

  it('refuses a folder that does not exist and keeps the saved one', () => {
    const settingsPath = createSettingsPath();
    const folder = createTempFolder();
    openFolder(folder, settingsPath);

    expect(() => openFolder(join(folder, 'missing'), settingsPath)).toThrow('not a folder');
    expect(openFolder(null, settingsPath)).toBe(folder);
  });

  it.each(['{', 'null', '{}', '{"rootDir":1}'])('ignores damaged settings: %s', (text) => {
    const settingsPath = join(createTempFolder(), 'settings.json');
    writeFileSync(settingsPath, text);

    expect(openFolder(null, settingsPath)).toBe(process.cwd());
  });

  it('keeps the other settings when it remembers a folder', () => {
    const settingsPath = createSettingsPath();
    const settingsFile = new SettingsFile(settingsPath);
    const folder = createTempFolder();
    settingsFile.save({ askBeforeEndingWithUnsentComments: false });

    RootFolder.open(folder, settingsFile);

    const saved: unknown = JSON.parse(readFileSync(settingsPath, 'utf8'));
    expect(saved).toEqual({ askBeforeEndingWithUnsentComments: false, rootDir: folder });
  });

  it('changes to another folder and remembers it', () => {
    const settingsPath = createSettingsPath();
    const folder = createTempFolder();
    const rootFolder = RootFolder.open(null, new SettingsFile(settingsPath));

    expect(rootFolder.change(folder)).toEqual({ ok: true, value: folder });
    expect(rootFolder.path).toBe(folder);
    expect(openFolder(null, settingsPath)).toBe(folder);
  });

  it('understands ~ as the home folder', () => {
    const rootFolder = RootFolder.open(null, new SettingsFile(createSettingsPath()));

    rootFolder.change('~');

    expect(rootFolder.path).toBe(homedir());
  });

  it('stays in the same folder when the new one does not exist', () => {
    const folder = createTempFolder();
    const rootFolder = RootFolder.open(folder, new SettingsFile(createSettingsPath()));

    expect(rootFolder.change(join(folder, 'missing')).ok).toBe(false);
    expect(rootFolder.path).toBe(folder);
  });
});
