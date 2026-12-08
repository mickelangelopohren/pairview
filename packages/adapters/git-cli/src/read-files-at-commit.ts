import type { CommitFiles, FileVersion } from '@pairview/core';
import { readBlobs } from './read-blobs.js';
import { runGit, splitNul } from './run-git.js';

interface TreeFile {
  readonly path: string;
  readonly hash: string;
}

export async function readFilesAtCommit({
  repoPath,
  commit,
  paths,
}: CommitFiles): Promise<ReadonlyMap<string, FileVersion>> {
  const treeFiles = await listTreeFiles(repoPath, commit);
  const requestedPaths = new Set(paths);
  const requestedFiles = treeFiles.filter((file) => requestedPaths.has(file.path));
  const hashes = requestedFiles.map((file) => file.hash);
  const versionsByHash = await readBlobs(repoPath, hashes);

  const versions = new Map<string, FileVersion>();

  for (const { path, hash } of requestedFiles) {
    const version = versionsByHash.get(hash);

    if (version !== undefined) versions.set(path, version);
  }

  return versions;
}

async function listTreeFiles(repoPath: string, commit: string): Promise<readonly TreeFile[]> {
  const output = await runGit(repoPath, ['ls-tree', '-r', '-z', '--full-tree', commit]);
  const entries = splitNul(output).map(parseTreeEntry);

  return entries.filter((entry) => entry.type === 'blob');
}

function parseTreeEntry(entry: string): TreeFile & { readonly type: string } {
  const pathStart = entry.indexOf('\t') + 1;
  const path = entry.slice(pathStart);
  const [, type = '', hash = ''] = entry.slice(0, pathStart - 1).split(' ');

  return { path, type, hash };
}
