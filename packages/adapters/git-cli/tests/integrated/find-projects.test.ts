import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GitCli } from '../../src/index.js';
import { SLOW_SETUP_TIMEOUT_MS } from '../support/helpers/platform.js';
import { expectSuccess } from '../support/helpers/read-changes.js';
import { createTempFolder, TempRepo, TOUCHED_AT } from '../support/helpers/temp-repo.js';

function createRepo(root: string, path: string): string {
  const repoPath = join(root, path);
  mkdirSync(repoPath, { recursive: true });

  return new TempRepo(repoPath).path;
}

async function findNames(root: string): Promise<readonly string[]> {
  const projects = expectSuccess(await new GitCli().findProjects(root));

  return projects.map(({ name }) => name);
}

describe('findProjects', () => {
  it('finds git projects at any level, sorted by path', async () => {
    const root = createTempFolder();
    const shop = createRepo(root, 'work/shop');
    const blog = createRepo(root, 'blog');
    mkdirSync(join(root, 'not-a-project'));

    expect(expectSuccess(await new GitCli().findProjects(root))).toEqual([
      { name: 'blog', path: blog, lastEditedAt: null, hasChanges: false },
      { name: 'shop', path: shop, lastEditedAt: null, hasChanges: false },
    ]);
  });

  it('finds the root folder itself when it is a project', async () => {
    const root = createTempFolder();
    createRepo(root, '.');

    expect(await findNames(root)).toHaveLength(1);
  });

  it('finds linked worktrees', async () => {
    const root = createTempFolder();
    mkdirSync(join(root, 'shop'));
    const repo = new TempRepo(join(root, 'shop'));
    repo.commit();
    repo.git('worktree', 'add', '--quiet', join(root, 'shop-fix'));

    expect(await findNames(root)).toEqual(['shop', 'shop-fix']);
  });

  it(
    'says when each project was last edited, however many there are',
    async () => {
      const root = createTempFolder();
      const names = Array.from({ length: 10 }, (_, index) => `project-${String(index)}`);

      for (const name of names) {
        const repo = new TempRepo(createRepo(root, name));
        repo.write({ 'a.ts': 'a' });
        repo.touch('a.ts');
      }

      const projects = expectSuccess(await new GitCli().findProjects(root));

      expect(projects.map(({ name }) => name)).toEqual(names);
      expect(new Set(projects.map(({ lastEditedAt }) => lastEditedAt?.getTime()))).toEqual(
        new Set([TOUCHED_AT.getTime()]),
      );
    },
    SLOW_SETUP_TIMEOUT_MS,
  );

  it('skips hidden folders, node_modules, links and projects inside projects', async () => {
    const root = createTempFolder();
    createRepo(root, 'shop');
    createRepo(root, 'shop/vendor/inner');
    createRepo(root, '.cache/hidden');
    createRepo(root, 'node_modules/package');
    symlinkSync(root, join(root, 'loop'));

    expect(await findNames(root)).toEqual(['shop']);
  });

  it('gives the real path of each project, as git does, when the root is reached through a link', async () => {
    const folder = createTempFolder();
    const realRoot = join(folder, 'real');
    const linkedRoot = join(folder, 'linked');
    const shop = createRepo(realRoot, 'shop');
    // A junction needs no admin rights on Windows; elsewhere the type is ignored.
    symlinkSync(realRoot, linkedRoot, 'junction');

    const [project] = expectSuccess(await new GitCli().findProjects(linkedRoot));

    expect(project?.path).toBe(shop);
    expect(await new GitCli().findRepoRoot(join(linkedRoot, 'shop'))).toEqual({
      ok: true,
      value: shop,
    });
  });

  it('rejects a root that does not exist or is a file', async () => {
    const root = createTempFolder();
    writeFileSync(join(root, 'file'), '');

    for (const path of ['missing', 'file']) {
      expect(await new GitCli().findProjects(join(root, path))).toEqual({
        ok: false,
        error: 'root-not-found',
      });
    }
  });
});
