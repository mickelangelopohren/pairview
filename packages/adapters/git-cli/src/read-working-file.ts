import type { FileVersion } from '@pairview/core';
import { lstat, readFile, readlink } from 'node:fs/promises';
import { join } from 'node:path';
import { isMissingFile } from './errors.js';
import { createFileVersion, hashBlob, isBinary, MAX_TEXT_BYTES } from './file-content.js';
import type { GitConfig } from './git-environment.js';
import { runGitText } from './run-git.js';

export interface WorkingFolder {
  readonly repoPath: string;
  readonly hashAlgorithm: string;
  readonly config: GitConfig;
  readonly filteredPaths: ReadonlySet<string>;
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
  const committableBytes = await convertLineEndings(folder, path, bytes);
  const contentHash = hashBlob(committableBytes, folder.hashAlgorithm);

  if (folder.filteredPaths.has(path)) return { contentHash, text: null };

  return createFileVersion(contentHash, committableBytes);
}

// Git can be set to turn CRLF into LF when committing. Without doing the same here, every line of
// such a file would look changed.
async function convertLineEndings(
  folder: WorkingFolder,
  path: string,
  bytes: Buffer,
): Promise<Buffer> {
  const hasWindowsLineEndings = bytes.includes('\r\n') && !isBinary(bytes);

  if (!hasWindowsLineEndings) return bytes;

  const unixText = bytes.toString('latin1').replaceAll('\r\n', '\n');
  const unixBytes = Buffer.from(unixText, 'latin1');
  const committedHash = await runGitText(
    folder.repoPath,
    ['hash-object', '--stdin', `--path=${path}`],
    { input: bytes, config: folder.config },
  );
  const isConverted = hashBlob(unixBytes, folder.hashAlgorithm) === committedHash;

  return isConverted ? unixBytes : bytes;
}
