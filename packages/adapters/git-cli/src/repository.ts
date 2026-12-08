import { realpath } from 'node:fs/promises';
import { tryGitText } from './run-git.js';

export async function isRepository(path: string): Promise<boolean> {
  const topLevel = await tryGitText(path, ['rev-parse', '--show-toplevel']);

  if (topLevel === null) return false;

  const realPath = await realpath(path);

  return topLevel === realPath;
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
