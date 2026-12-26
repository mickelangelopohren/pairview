import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GitCli } from '../../src/index.js';
import { readChanges, readTexts } from '../support/helpers/read-changes.js';
import { createTempFolder, TempRepo } from '../support/helpers/temp-repo.js';

const git = new GitCli();

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('read-only access', () => {
  it('leaves the .git folder untouched', async () => {
    const repo = new TempRepo();
    const commit = repo.commit({ 'a.ts': 'a', 'touched.ts': 'same' });
    repo.git('switch', '--quiet', '--create', 'feature');
    repo.touch('touched.ts');
    repo.write({ 'a.ts': 'changed\r\n', 'untracked.ts': 'new' });
    repo.write({ 'large.txt': 'x'.repeat(3 * 1024 * 1024) });
    const before = repo.fingerprintGitFolder();

    await git.findProjects(repo.path);
    await git.findRepoRoot(repo.path);
    await git.listRefs(repo.path);
    await readChanges(repo);
    await readChanges(repo, 'feature', 'main');
    await git.readFilesAtCommit({ repoPath: repo.path, commit, paths: ['a.ts'] });
    const contentHash = repo.git('rev-parse', `${commit}:a.ts`);
    await git.readBytes({ repoPath: repo.path, path: 'a.ts', contentHash });

    expect(repo.fingerprintGitFolder()).toEqual(before);
  });

  it('never runs the filter or monitor commands of the project', async () => {
    const marker = join(createTempFolder(), 'marker');
    const repo = new TempRepo();
    repo.commit({ '.gitattributes': '*.bin filter=spy\n', 'a.bin': 'old', 'b.txt': 'old' });
    const spy = `touch '${marker}'; cat`;
    repo.git('config', 'filter.spy.clean', spy);
    repo.git('config', 'filter.spy.process', spy);
    repo.git('config', 'filter.spy.required', 'true');
    repo.git('config', 'core.fsmonitor', spy);
    repo.write({ 'a.bin': 'new\r\n', 'b.txt': 'new' });

    const texts = await readTexts(repo, 'main');

    expect(texts).toEqual({ 'a.bin': null, 'b.txt': 'new' });
    expect(existsSync(marker)).toBe(false);
  });

  // Git compares the content, through the filter, only when the file kept its size.
  it('never runs a filter to find when a project was last edited', async () => {
    const marker = join(createTempFolder(), 'marker');
    const repo = new TempRepo();
    repo.commit({ '.gitattributes': '*.bin filter=spy\n', 'a.bin': 'old' });
    repo.git('config', 'filter.spy.clean', `touch '${marker}'; cat`);
    repo.write({ 'a.bin': 'new' });
    repo.touch('a.bin');

    await git.findProjects(repo.path);

    expect(existsSync(marker)).toBe(false);
  });

  it('never runs the signature program of a project to list it', async () => {
    const folder = createTempFolder();
    const marker = join(folder, 'marker');
    const program = join(folder, 'sign');
    const signature = '-----BEGIN PGP SIGNATURE-----\\nx\\n-----END PGP SIGNATURE-----\\n';
    writeFileSync(
      program,
      `#!/bin/sh\ntouch '${marker}'\ncat > /dev/null\nprintf '\\n[GNUPG:] SIG_CREATED \\n' >&2\nprintf -- '${signature}'\n`,
      { mode: 0o700 },
    );
    const repo = new TempRepo();
    repo.git('config', 'gpg.program', program);
    repo.git('config', 'commit.gpgSign', 'true');
    repo.git('config', 'log.showSignature', 'true');
    repo.commit({ 'a.ts': 'a' });
    rmSync(marker);

    await git.findProjects(repo.path);

    expect(existsSync(marker)).toBe(false);
  });

  it('ignores git variables inherited from another project', async () => {
    const other = new TempRepo();
    other.commit({ 'other.ts': 'other' });
    const repo = new TempRepo();
    repo.commit();
    repo.write({ 'a.ts': 'a' });
    vi.stubEnv('GIT_DIR', join(other.path, '.git'));
    vi.stubEnv('GIT_INDEX_FILE', join(other.path, '.git/index'));

    expect(await readTexts(repo, 'main')).toEqual({ 'a.ts': 'a' });
  });
});
