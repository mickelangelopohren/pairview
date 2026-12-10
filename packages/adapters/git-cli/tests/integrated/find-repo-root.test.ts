import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitCli } from '../../src/index.js';
import { createTempFolder, TempRepo } from '../support/helpers/temp-repo.js';

const NOT_FOUND = Object.freeze({ ok: false, error: 'repo-not-found' });

function createRepo(): TempRepo {
  const folder = join(createTempFolder(), 'shop');
  mkdirSync(folder);

  return new TempRepo(folder);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('findRepoRoot', () => {
  it('finds the project from its top folder', async () => {
    const repo = createRepo();

    expect(await new GitCli().findRepoRoot(repo.path)).toEqual({ ok: true, value: repo.path });
  });

  it('finds the project from a folder inside it', async () => {
    const repo = createRepo();
    const folder = join(repo.path, 'src', 'cart');
    mkdirSync(folder, { recursive: true });

    expect(await new GitCli().findRepoRoot(folder)).toEqual({ ok: true, value: repo.path });
  });

  it('finds a linked worktree, not the project it comes from', async () => {
    const repo = createRepo();
    repo.commit();
    const worktree = join(repo.path, '..', 'shop-fix');
    repo.git('worktree', 'add', '--quiet', worktree);

    expect(await new GitCli().findRepoRoot(worktree)).toEqual({ ok: true, value: worktree });
  });

  it('ignores git variables inherited from another project', async () => {
    const other = createRepo();
    const repo = createRepo();
    vi.stubEnv('GIT_DIR', join(other.path, '.git'));
    vi.stubEnv('GIT_WORK_TREE', other.path);

    expect(await new GitCli().findRepoRoot(repo.path)).toEqual({ ok: true, value: repo.path });
  });

  it('finds no project for a folder outside any project', async () => {
    expect(await new GitCli().findRepoRoot(createTempFolder())).toEqual(NOT_FOUND);
  });

  it('finds no project for a folder that does not exist or is a file', async () => {
    const folder = createTempFolder();
    writeFileSync(join(folder, 'file'), '');

    for (const path of ['missing', 'file']) {
      expect(await new GitCli().findRepoRoot(join(folder, path))).toEqual(NOT_FOUND);
    }
  });
});
