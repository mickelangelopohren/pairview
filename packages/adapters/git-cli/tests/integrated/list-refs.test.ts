import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GitCli } from '../../src/index.js';
import { expectSuccess } from '../support/helpers/read-changes.js';
import { createTempFolder, TempRepo } from '../support/helpers/temp-repo.js';

const git = new GitCli();

function createRemoteBranch(repo: TempRepo, name: string): void {
  repo.git('update-ref', `refs/remotes/${name}`, 'HEAD');
}

describe('listRefs', () => {
  it('lists local and remote branches and the current one', async () => {
    const repo = new TempRepo();
    repo.commit();
    repo.git('switch', '--quiet', '--create', 'feature/cart');
    createRemoteBranch(repo, 'origin/develop');
    createRemoteBranch(repo, 'origin/trunk');
    repo.git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/trunk');

    expect(expectSuccess(await git.listRefs(repo.path))).toEqual({
      localBranches: ['feature/cart', 'main'],
      remoteBranches: ['origin/develop', 'origin/trunk'],
      currentBranch: 'feature/cart',
      defaultBase: 'origin/trunk',
    });
  });

  it('falls back to a common base branch when the remote has no default', async () => {
    const repo = new TempRepo();
    repo.commit();
    createRemoteBranch(repo, 'origin/develop');
    createRemoteBranch(repo, 'origin/main');

    expect(expectSuccess(await git.listRefs(repo.path)).defaultBase).toBe('origin/main');
  });

  it('falls back to a common local branch in a project without a remote', async () => {
    const repo = new TempRepo();
    repo.commit();
    repo.git('switch', '--quiet', '--create', 'feature/cart');

    expect(expectSuccess(await git.listRefs(repo.path)).defaultBase).toBe('main');
  });

  it('has no default base when no branch has a common name', async () => {
    const repo = new TempRepo();
    repo.commit();
    repo.git('branch', '--move', 'feature/cart');

    expect(expectSuccess(await git.listRefs(repo.path)).defaultBase).toBeNull();
  });

  it('has no current branch when a commit is checked out directly', async () => {
    const repo = new TempRepo();
    repo.commit();
    repo.git('switch', '--quiet', '--detach');

    expect(expectSuccess(await git.listRefs(repo.path)).currentBranch).toBeNull();
  });

  it('lists nothing in a project without commits', async () => {
    const refs = expectSuccess(await git.listRefs(new TempRepo().path));

    expect(refs).toMatchObject({ localBranches: [], remoteBranches: [], currentBranch: 'main' });
  });

  it('rejects folders that are not the root of a project', async () => {
    const repo = new TempRepo();
    repo.commit({ 'src/cart.ts': 'cart' });
    const folder = createTempFolder();

    for (const path of [folder, join(folder, 'missing'), join(repo.path, 'src')]) {
      expect(await git.listRefs(path)).toEqual({ ok: false, error: 'repo-not-found' });
    }
  });
});
