import { fail, succeed, type Result } from '@pairview/core';
import { statSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import type { SettingsFile } from './settings-file.js';
import { UserError } from './user-error.js';

export class RootFolder {
  private constructor(
    private currentPath: string,
    private readonly settingsFile: SettingsFile,
  ) {}

  static open(requestedFolder: string | null, settingsFile: SettingsFile): RootFolder {
    const folder = requestedFolder ?? readSavedFolder(settingsFile) ?? process.cwd();
    const path = resolve(folder);

    if (!isFolder(path)) {
      throw new UserError(`${path} is not a folder. Choose one: pairview <folder>`);
    }

    if (requestedFolder !== null) settingsFile.save({ rootDir: path });

    return new RootFolder(path, settingsFile);
  }

  get path(): string {
    return this.currentPath;
  }

  change(folder: string): Result<string, 'folder-not-found'> {
    const path = resolve(expandHome(folder));

    if (!isFolder(path)) return fail('folder-not-found');

    this.settingsFile.save({ rootDir: path });
    this.currentPath = path;

    return succeed(path);
  }
}

function isFolder(path: string): boolean {
  return statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false;
}

// A terminal replaces ~ by itself, but a web page does not.
function expandHome(folder: string): string {
  return folder.replace(/^~(?=$|[/\\])/, homedir());
}

function readSavedFolder(settingsFile: SettingsFile): string | null {
  const { rootDir } = settingsFile.read();

  return typeof rootDir === 'string' ? rootDir : null;
}
