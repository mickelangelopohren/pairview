import { rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Project } from '@pairview/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitCli } from '../../src/index.js';
import { expectSuccess } from '../support/helpers/read-changes.js';
import { TempRepo, TOUCHED_AT } from '../support/helpers/temp-repo.js';

const COMMITTED_AT = new Date('2026-01-02T03:04:05Z');

afterEach(() => {
  vi.unstubAllEnvs();
});

function createRepoWithCommit(): TempRepo {
  const repo = new TempRepo();
  vi.stubEnv('GIT_COMMITTER_DATE', COMMITTED_AT.toISOString());
  repo.commit({ 'a.ts': 'a', 'b.ts': 'b', '.gitignore': 'dist\n' });

  return repo;
}

async function findProject(repo: TempRepo): Promise<Project | undefined> {
  const [project] = expectSuccess(await new GitCli().findProjects(repo.path));

  return project;
}

async function findLastEdit(repo: TempRepo): Promise<Date | null | undefined> {
  const project = await findProject(repo);

  return project?.lastEditedAt;
}

async function hasChanges(repo: TempRepo): Promise<boolean | undefined> {
  const project = await findProject(repo);

  return project?.hasChanges;
}

describe('the last edit of a project', () => {
  it('is its last commit when nothing changed since', async () => {
    expect(await findLastEdit(createRepoWithCommit())).toEqual(COMMITTED_AT);
  });

  it('is the edit of a changed file', async () => {
    const repo = createRepoWithCommit();
    repo.write({ 'a.ts': 'changed' });
    repo.touch('a.ts');

    expect(await findLastEdit(repo)).toEqual(TOUCHED_AT);
  });

  it('is the edit of a new file, also inside a new folder', async () => {
    const repo = createRepoWithCommit();
    repo.write({ 'new folder/ação.ts': 'new' });
    repo.touch('new folder/ação.ts');

    expect(await findLastEdit(repo)).toEqual(TOUCHED_AT);
  });

  it('does not count ignored files, such as build output', async () => {
    const repo = createRepoWithCommit();
    repo.write({ 'dist/a.js': 'built' });
    repo.touch('dist/a.js');

    expect(await findLastEdit(repo)).toEqual(COMMITTED_AT);
  });

  it('is the last commit when the only change is a deleted file', async () => {
    const repo = createRepoWithCommit();
    repo.remove('b.ts');

    expect(await findLastEdit(repo)).toEqual(COMMITTED_AT);
  });

  it('is unknown in a project with no commits and no files', async () => {
    expect(await findLastEdit(new TempRepo())).toBeNull();
  });

  it('is unknown, with the project still listed, when git cannot read it', async () => {
    const repo = createRepoWithCommit();
    rmSync(join(repo.path, '.git/HEAD'));

    expect(await findLastEdit(repo)).toBeNull();
  });
});

describe('whether a project has changes to review', () => {
  it('has none when everything is on the default base', async () => {
    expect(await hasChanges(createRepoWithCommit())).toBe(false);
  });

  it('has some with a changed, new or deleted file', async () => {
    const changed = createRepoWithCommit();
    changed.write({ 'a.ts': 'changed' });
    const added = createRepoWithCommit();
    added.write({ 'new.ts': 'new' });
    const deleted = createRepoWithCommit();
    deleted.remove('b.ts');

    expect(await hasChanges(changed)).toBe(true);
    expect(await hasChanges(added)).toBe(true);
    expect(await hasChanges(deleted)).toBe(true);
  });

  it('has some with commits that are not on the default base yet', async () => {
    const repo = createRepoWithCommit();
    repo.git('switch', '--quiet', '--create', 'feature');
    repo.commit({ 'a.ts': 'changed' });

    expect(await hasChanges(repo)).toBe(true);
  });

  it('has some with commits that were not pushed', async () => {
    const repo = createRepoWithCommit();
    repo.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    expect(await hasChanges(repo)).toBe(false);

    repo.commit({ 'a.ts': 'changed' });

    expect(await hasChanges(repo)).toBe(true);
  });

  it('has none when only the base moved on', async () => {
    const repo = createRepoWithCommit();
    repo.git('branch', 'feature');
    repo.commit({ 'a.ts': 'changed' });
    repo.git('switch', '--quiet', 'feature');

    expect(await hasChanges(repo)).toBe(false);
  });
});
