import { describe, expect, it } from 'vitest';
import { GitCli } from '../../src/index.js';
import { TempRepo } from '../support/helpers/temp-repo.js';
import { outsideWindows, SLOW_SETUP_TIMEOUT_MS } from '../support/helpers/platform.js';

const git = new GitCli();

describe('readFilesAtCommit', () => {
  it('reads files as they were in the commit', async () => {
    const repo = new TempRepo();
    const commit = repo.commit({ 'src/a.ts': 'old', 'b.ts': 'b' });
    repo.commit({ 'src/a.ts': 'new' });

    const files = await git.readFilesAtCommit({ repoPath: repo.path, commit, paths: ['src/a.ts'] });

    expect([...files]).toEqual([
      ['src/a.ts', { contentHash: repo.git('rev-parse', `${commit}:src/a.ts`), text: 'old' }],
    ]);
  });

  it('leaves out files that did not exist, and folders', async () => {
    const repo = new TempRepo();
    const commit = repo.commit({ 'src/a.ts': 'a' });
    const paths = ['missing.ts', 'src'];

    expect((await git.readFilesAtCommit({ repoPath: repo.path, commit, paths })).size).toBe(0);
  });

  it('reads files with the same content, special names or binary content', async () => {
    const repo = new TempRepo();
    const files = {
      'a.ts': 'same\n\n',
      'b c.ts': 'same\n\n',
      ...outsideWindows({ 'new\nline.ts': '', '*.ts': 'star' }),
    };
    const commit = repo.commit({ ...files, image: Buffer.from([1, 0, 2]) });
    const paths = [...Object.keys(files), 'image'];

    const versions = await git.readFilesAtCommit({ repoPath: repo.path, commit, paths });
    const texts = Object.fromEntries([...versions].map(([path, { text }]) => [path, text]));

    expect(texts).toEqual({ ...files, image: null });
  });

  it(
    'reads many files at once',
    async () => {
      const repo = new TempRepo();
      const names = Array.from({ length: 500 }, (_, index) => `file-${String(index)}.ts`);
      const commit = repo.commit(Object.fromEntries(names.map((name) => [name, name])));

      const versions = await git.readFilesAtCommit({ repoPath: repo.path, commit, paths: names });

      expect(versions.size).toBe(500);
    },
    SLOW_SETUP_TIMEOUT_MS,
  );

  it('fails on an unknown commit', async () => {
    const repo = new TempRepo();
    const request = { repoPath: repo.path, commit: 'unknown', paths: ['a.ts'] };

    await expect(git.readFilesAtCommit(request)).rejects.toThrow('ls-tree');
  });
});
