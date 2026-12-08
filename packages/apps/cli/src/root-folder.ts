import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { UserError } from './user-error.js';

const OWNER_ONLY_FOLDER = 0o700;

export function chooseRootFolder(requestedFolder: string | null, settingsPath: string): string {
  const folder = requestedFolder ?? readSavedFolder(settingsPath) ?? process.cwd();
  const rootDir = resolve(folder);
  const isFolder = statSync(rootDir, { throwIfNoEntry: false })?.isDirectory() ?? false;

  if (!isFolder) throw new UserError(`${rootDir} is not a folder. Choose one: pairview <folder>`);

  if (requestedFolder !== null) saveFolder(rootDir, settingsPath);

  return rootDir;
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
