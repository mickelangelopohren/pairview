import { fail, succeed, type RepoNotFound, type Result } from '@pairview/core';
import { realpath } from 'node:fs/promises';
import { tryGitText } from './run-git.js';

export async function isRepository(path: string): Promise<boolean> {
  const topLevel = await findTopLevel(path);

  if (topLevel === null) return false;

  const realPath = await realpath(path);

  return topLevel === realPath;
}

// An agent can work anywhere inside a project, but reviews are saved under its top folder.
export async function findRepoRoot(folder: string): Promise<Result<string, RepoNotFound>> {
  const topLevel = await findTopLevel(folder);

  return topLevel === null ? fail('repo-not-found') : succeed(topLevel);
}

// Git prints forward slashes on Windows too, so its paths only compare once Node has rewritten them.
async function findTopLevel(folder: string): Promise<string | null> {
  const topLevel = await tryGitText(folder, ['rev-parse', '--show-toplevel']);

  return topLevel === null ? null : realpath(topLevel);
}

export function resolveCommit(repoPath: string, ref: string): Promise<string | null> {
  const revision = `${ref}^{commit}`;

  return tryGitText(repoPath, ['rev-parse', '--verify', '--quiet', '--end-of-options', revision]);
}

export function findMergeBase(
  repoPath: string,
  baseCommit: string,
  headCommit: string,
): Promise<string | null> {
  return tryGitText(repoPath, ['merge-base', baseCommit, headCommit]);
}

export function findCurrentBranch(repoPath: string): Promise<string | null> {
  return tryGitText(repoPath, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
}
