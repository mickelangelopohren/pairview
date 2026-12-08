import type { FileVersion } from '@pairview/core';
import { createFileVersion, MAX_TEXT_BYTES } from './file-content.js';
import { runGit, runGitText } from './run-git.js';

const NEWLINE = '\n';

export async function readBlobs(
  repoPath: string,
  hashes: readonly string[],
): Promise<ReadonlyMap<string, FileVersion>> {
  const uniqueHashes = [...new Set(hashes)];
  const readableHashes = await selectReadable(repoPath, uniqueHashes);
  const readableVersions = await readVersions(repoPath, readableHashes);
  const unreadableVersions = uniqueHashes.map((hash): [string, FileVersion] => {
    return [hash, { contentHash: hash, text: null }];
  });

  return new Map([...unreadableVersions, ...readableVersions]);
}

async function selectReadable(
  repoPath: string,
  hashes: readonly string[],
): Promise<readonly string[]> {
  if (hashes.length === 0) return [];

  const input = joinLines(hashes);
  const output = await runGitText(repoPath, ['cat-file', '--batch-check'], { input });
  const headers = output.split(NEWLINE).map(parseHeader);
  const readable = headers.filter(({ type, size }) => type === 'blob' && size <= MAX_TEXT_BYTES);

  return readable.map(({ hash }) => hash);
}

async function readVersions(
  repoPath: string,
  hashes: readonly string[],
): Promise<readonly [string, FileVersion][]> {
  if (hashes.length === 0) return [];

  const input = joinLines(hashes);
  const output = await runGit(repoPath, ['cat-file', '--batch'], { input });

  return parseBatch(output);
}

function parseBatch(output: Buffer): readonly [string, FileVersion][] {
  const versions: [string, FileVersion][] = [];
  let position = 0;

  while (position < output.length) {
    const headerEnd = output.indexOf(NEWLINE, position);
    const header = output.toString('utf8', position, headerEnd);
    const { hash, size } = parseHeader(header);
    const contentStart = headerEnd + NEWLINE.length;
    const contentEnd = contentStart + size;
    const content = output.subarray(contentStart, contentEnd);

    versions.push([hash, createFileVersion(hash, content)]);
    position = contentEnd + NEWLINE.length;
  }

  return versions;
}

function parseHeader(header: string): { hash: string; type: string; size: number } {
  const [hash = '', type = '', size = ''] = header.split(' ');

  return { hash, type, size: Number(size) };
}

function joinLines(lines: readonly string[]): string {
  return lines.map((line) => `${line}${NEWLINE}`).join('');
}
