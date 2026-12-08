import { fail, succeed, type ProjectRefs, type RepoNotFound, type Result } from '@pairview/core';
import { findCurrentBranch, isRepository } from './repository.js';
import { runGitText, tryGitText } from './run-git.js';

const LOCAL_PREFIX = 'refs/heads/';
const REMOTE_PREFIX = 'refs/remotes/';
const COMMON_BASES = Object.freeze(['origin/main', 'origin/master', 'origin/develop']);

export async function listRefs(repoPath: string): Promise<Result<ProjectRefs, RepoNotFound>> {
  const exists = await isRepository(repoPath);

  if (!exists) return fail('repo-not-found');

  const localBranches = await listBranches(repoPath, LOCAL_PREFIX);
  const remoteBranches = await listBranches(repoPath, REMOTE_PREFIX);
  const currentBranch = await findCurrentBranch(repoPath);
  const defaultBase = await findDefaultBase(repoPath, remoteBranches);

  return succeed({ localBranches, remoteBranches, currentBranch, defaultBase });
}

async function listBranches(repoPath: string, prefix: string): Promise<readonly string[]> {
  const format = '%(if)%(symref)%(then)%(else)%(refname)%(end)';
  const output = await runGitText(repoPath, ['for-each-ref', `--format=${format}`, prefix]);
  const refNames = output.split('\n').filter((refName) => refName !== '');

  return refNames.map((refName) => refName.slice(prefix.length));
}

async function findDefaultBase(
  repoPath: string,
  remoteBranches: readonly string[],
): Promise<string | null> {
  const originHead = await tryGitText(repoPath, [
    'symbolic-ref',
    '--quiet',
    'refs/remotes/origin/HEAD',
  ]);
  const originBranch = originHead?.slice(REMOTE_PREFIX.length) ?? '';
  const candidates = [originBranch, ...COMMON_BASES];

  return candidates.find((candidate) => remoteBranches.includes(candidate)) ?? null;
}
