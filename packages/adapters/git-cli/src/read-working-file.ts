import type { FileVersion } from '@pairview/core';
import { lstat, readFile, readlink } from 'node:fs/promises';
import { join } from 'node:path';
import { isMissingFile } from './errors.js';
import { createFileVersion, hashBlob, isBinary, MAX_TEXT_BYTES, readText } from './file-content.js';
import type { GitConfig } from './git-environment.js';
import type { ConvertedPaths } from './git-filters.js';
import { runGitText, tryGitText } from './run-git.js';

export interface WorkingFolder extends ConvertedPaths {
  readonly repoPath: string;
  readonly hashAlgorithm: string;
  readonly config: GitConfig;
}

export async function readWorkingFile(
  folder: WorkingFolder,
  path: string,
): Promise<FileVersion | null> {
  try {
    return await readExistingFile(folder, path);
  } catch (error) {
    if (isMissingFile(error)) return null;

    throw error;
  }
}

async function readExistingFile(folder: WorkingFolder, path: string): Promise<FileVersion | null> {
  const absolutePath = join(folder.repoPath, path);
  const stats = await lstat(absolutePath);

  if (stats.isSymbolicLink()) return readLink(folder, absolutePath);
  if (!stats.isFile()) return null;
  if (stats.size > MAX_TEXT_BYTES) return readLargeFile(folder, path);

  return readRegularFile(folder, path);
}

// Git stores a link as the path it points to, so the target itself is never read.
async function readLink(folder: WorkingFolder, absolutePath: string): Promise<FileVersion> {
  const target = await readlink(absolutePath, { encoding: 'buffer' });
  const contentHash = hashBlob(target, folder.hashAlgorithm);

  return createFileVersion(contentHash, target);
}

async function readLargeFile(folder: WorkingFolder, path: string): Promise<FileVersion> {
  const args = ['hash-object', '--no-filters', '--', path];
  const contentHash = await runGitText(folder.repoPath, args);

  return { contentHash, text: null };
}

async function readRegularFile(folder: WorkingFolder, path: string): Promise<FileVersion> {
  const bytes = await readFile(join(folder.repoPath, path));
  const committableBytes = await convertAsGitDoes(folder, path, bytes);
  const contentHash = hashBlob(committableBytes, folder.hashAlgorithm);

  if (folder.filteredPaths.has(path)) return { contentHash, text: null };

  return createFileVersion(contentHash, committableBytes);
}

// Git can be set to turn CRLF into LF, or another encoding into UTF-8, when committing. Without
// doing the same here, lines of such a file that did not change would look changed.
async function convertAsGitDoes(
  folder: WorkingFolder,
  path: string,
  bytes: Buffer,
): Promise<Buffer> {
  const conversions = listPossibleConversions(bytes, folder.encodedPaths.has(path));

  if (conversions.length === 0) return bytes;

  const committedHash = await tryGitText(
    folder.repoPath,
    ['hash-object', '--stdin', `--path=${path}`],
    { input: bytes, config: folder.config },
  );
  const committed = conversions.find((converted) => {
    return hashBlob(converted, folder.hashAlgorithm) === committedHash;
  });

  return committed ?? bytes;
}

function listPossibleConversions(bytes: Buffer, hasDeclaredEncoding: boolean): readonly Buffer[] {
  const text = hasDeclaredEncoding ? readText(bytes) : null;

  if (text !== null) return [Buffer.from(text), Buffer.from(useUnixLineEndings(text))];

  const hasWindowsLineEndings = bytes.includes('\r\n') && !isBinary(bytes);

  if (!hasWindowsLineEndings) return [];

  return [Buffer.from(useUnixLineEndings(bytes.toString('latin1')), 'latin1')];
}

function useUnixLineEndings(text: string): string {
  return text.replaceAll('\r\n', '\n');
}
