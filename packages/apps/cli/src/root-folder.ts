import { fail, succeed, type Result } from '@pairview/core';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { UserError } from './user-error.js';

const OWNER_ONLY_FOLDER = 0o700;

export class RootFolder {
  private constructor(
    private currentPath: string,
    private readonly settingsPath: string,
  ) {}

  static open(requestedFolder: string | null, settingsPath: string): RootFolder {
    const folder = requestedFolder ?? readSavedFolder(settingsPath) ?? process.cwd();
    const path = resolve(folder);

    if (!isFolder(path)) {
      throw new UserError(`${path} is not a folder. Choose one: pairview <folder>`);
    }

    if (requestedFolder !== null) saveFolder(path, settingsPath);

    return new RootFolder(path, settingsPath);
  }

  get path(): string {
    return this.currentPath;
  }

  change(folder: string): Result<string, 'folder-not-found'> {
    const path = resolve(expandHome(folder));

    if (!isFolder(path)) return fail('folder-not-found');

    saveFolder(path, this.settingsPath);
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

function readSavedFolder(settingsPath: string): string | null {
  if (!existsSync(settingsPath)) return null;

  const text = readFileSync(settingsPath, 'utf8');
  const settings = parseJson(text);

  // Damaged settings are ignored, since they only hold the folder.
  return hasFolder(settings) ? settings.rootDir : null;
}

function hasFolder(settings: unknown): settings is { readonly rootDir: string } {
  if (typeof settings !== 'object' || settings === null) return false;

  return 'rootDir' in settings && typeof settings.rootDir === 'string';
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) return null;

    throw error;
  }
}

function saveFolder(rootDir: string, settingsPath: string): void {
  const settings = JSON.stringify({ rootDir }, null, 2);

  mkdirSync(dirname(settingsPath), { recursive: true, mode: OWNER_ONLY_FOLDER });
  writeFileSync(settingsPath, `${settings}\n`);
}
