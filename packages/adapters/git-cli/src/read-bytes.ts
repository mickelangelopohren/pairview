import type { StoredFile } from '@pairview/core';
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isMissingFile } from './errors.js';
import { hashBlob } from './file-content.js';
import { runGit, tryGitText } from './run-git.js';

export const MAX_BYTES = 20 * 1024 * 1024;

const SHA256_HEX_LENGTH = 64;

// Git has only what was committed, so the project's folder is read first. Its file counts only
// while it still has the content that was asked for.
export async function readBytes(file: StoredFile): Promise<Uint8Array | null> {
  const workingBytes = await readWorkingBytes(file);

  return workingBytes ?? (await readCommittedBytes(file));
}

async function readWorkingBytes({
  repoPath,
  path,
  contentHash,
}: StoredFile): Promise<Buffer | null> {
  const bytes = await readSmallFile(join(repoPath, path));

  if (bytes === null) return null;

  const algorithm = contentHash.length === SHA256_HEX_LENGTH ? 'sha256' : 'sha1';

  return hashBlob(bytes, algorithm) === contentHash ? bytes : null;
}

async function readSmallFile(absolutePath: string): Promise<Buffer | null> {
  try {
    const stats = await lstat(absolutePath);

    if (!stats.isFile() || stats.size > MAX_BYTES) return null;

    return await readFile(absolutePath);
  } catch (error) {
    if (isMissingFile(error)) return null;

    throw error;
  }
}

async function readCommittedBytes({ repoPath, contentHash }: StoredFile): Promise<Buffer | null> {
  const size = await tryGitText(repoPath, ['cat-file', '-s', contentHash]);

  if (size === null || Number(size) > MAX_BYTES) return null;

  return runGit(repoPath, ['cat-file', 'blob', contentHash]);
}
