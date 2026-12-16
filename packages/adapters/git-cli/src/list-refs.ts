import { fail, succeed, type ProjectRefs, type RepoNotFound, type Result } from '@pairview/core';
import { findDefaultBase } from './find-default-base.js';
import { findCurrentBranch, isRepository } from './repository.js';
import { runGitText } from './run-git.js';

const LOCAL_PREFIX = 'refs/heads/';
const REMOTE_PREFIX = 'refs/remotes/';

export async function listRefs(repoPath: string): Promise<Result<ProjectRefs, RepoNotFound>> {
  const exists = await isRepository(repoPath);

  if (!exists) return fail('repo-not-found');

  const localBranches = await listBranches(repoPath, LOCAL_PREFIX);
  const remoteBranches = await listBranches(repoPath, REMOTE_PREFIX);
  const currentBranch = await findCurrentBranch(repoPath);
  const defaultBase = await findDefaultBase(repoPath);

  return succeed({
    localBranches,
    remoteBranches,
    currentBranch,
    defaultBase: defaultBase?.name ?? null,
  });
}

async function listBranches(repoPath: string, prefix: string): Promise<readonly string[]> {
  const format = '%(if)%(symref)%(then)%(else)%(refname)%(end)';
  const output = await runGitText(repoPath, ['for-each-ref', `--format=${format}`, prefix]);
  const refNames = output.split('\n').filter((refName) => refName !== '');

  return refNames.map((refName) => refName.slice(prefix.length));
}
