import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GitCli } from '../../src/index.js';
import { readChanges, readTexts } from '../support/helpers/read-changes.js';
import { IS_WINDOWS, outsideWindows } from '../support/helpers/platform.js';
import { createTempFolder, TempRepo } from '../support/helpers/temp-repo.js';

const TWO_MEGABYTES = 2 * 1024 * 1024;

function createFeatureBranch(files: Readonly<Record<string, string | Buffer>> = {}): TempRepo {
  const repo = new TempRepo();
  repo.commit(files);
  repo.git('switch', '--quiet', '--create', 'feature');

  return repo;
}

describe('readChangedFiles on the current branch', () => {
  it('reads nothing when nothing changed', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'a' });

    expect(await readTexts(repo)).toEqual({});
  });

  it('reads committed, staged, unstaged and untracked changes', async () => {
    const repo = createFeatureBranch({ 'unstaged.ts': 'old', 'same.ts': 'same' });
    repo.commit({ 'committed.ts': 'committed' });
    repo.write({ 'staged.ts': 'staged' });
    repo.git('add', 'staged.ts');
    repo.write({ 'unstaged.ts': 'unstaged', 'folder/untracked.ts': 'untracked' });

    expect(await readTexts(repo)).toEqual({
      'committed.ts': 'committed',
      'staged.ts': 'staged',
      'unstaged.ts': 'unstaged',
      'folder/untracked.ts': 'untracked',
    });
  });

  it('reads the version on disk, not the staged or committed one', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'base' });
    repo.commit({ 'a.ts': 'committed' });
    repo.write({ 'a.ts': 'staged' });
    repo.git('add', 'a.ts');
    repo.write({ 'a.ts': 'on disk' });

    expect(await readTexts(repo)).toEqual({ 'a.ts': 'on disk' });
  });

  it('reads accents in older encodings, on disk and in commits', async () => {
    const oldWindows = Buffer.from('olá coração', 'latin1');
    const utf16 = Buffer.from('\ufeffolá coração', 'utf16le');
    const repo = createFeatureBranch();
    repo.commit({ 'committed.txt': oldWindows, 'committed-16.txt': utf16 });
    repo.git('switch', '--quiet', '--create', 'other');

    const committed = await readTexts(repo);
    repo.write({ 'disk.txt': oldWindows, 'disk-16.txt': utf16 });
    const onDisk = await readTexts(repo, 'other');

    expect(new Set(Object.values(committed))).toEqual(new Set(['olá coração']));
    expect(Object.keys(onDisk)).toHaveLength(4);
    expect(new Set(Object.values(onDisk))).toEqual(new Set(['olá coração']));
  });

  it('reads files with a declared encoding as git commits them', async () => {
    const encodings = [
      'windows.txt working-tree-encoding=windows-1252',
      'utf-16.txt working-tree-encoding=UTF-16',
      'lines.txt text eol=crlf working-tree-encoding=windows-1252',
      'wrong.txt working-tree-encoding=nonsense',
    ];
    const repo = createFeatureBranch({ '.gitattributes': encodings.join('\n') });
    repo.write({
      'windows.txt': Buffer.from('olá\n', 'latin1'),
      'utf-16.txt': Buffer.from('\ufeffolá\n', 'utf16le'),
      'lines.txt': Buffer.from('olá\r\n', 'latin1'),
      'wrong.txt': Buffer.from('olá\n', 'latin1'),
    });

    const { files } = await readChanges(repo);
    const encodingsByPath = files.map(({ path, version }) => [
      path,
      version?.text,
      version === null ? null : new GitCli().findEncoding(version),
    ]);

    expect(encodingsByPath.sort()).toEqual([
      ['lines.txt', 'olá\n', 'utf-8'],
      ['utf-16.txt', 'olá\n', 'utf-8'],
      ['windows.txt', 'olá\n', 'utf-8'],
      ['wrong.txt', 'olá\n', 'older'],
    ]);
  });

  it('reads no version for deleted files', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'a', 'b.ts': 'b' });
    repo.remove('a.ts');
    repo.git('rm', '--quiet', 'b.ts');

    const { files } = await readChanges(repo);

    expect(files).toEqual([
      { path: 'a.ts', version: null },
      { path: 'b.ts', version: null },
    ]);
  });

  it('never reads ignored files, even if they used to be committed', async () => {
    const repo = createFeatureBranch({ '.env': 'SECRET=1', 'a.ts': 'a' });
    repo.git('rm', '--quiet', '--cached', '.env');
    repo.write({ '.gitignore': '.env\n*.log\n', 'debug.log': 'log' });

    expect(await readTexts(repo)).toEqual({ '.env': null, '.gitignore': '.env\n*.log\n' });
  });

  it('reads a file removed from git but still on disk', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'old' });
    repo.git('rm', '--quiet', '--cached', 'a.ts');
    repo.write({ 'a.ts': 'new' });

    expect(await readTexts(repo)).toEqual({ 'a.ts': 'new' });
  });

  it('compares with the point where the branches split', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'base' });
    const splitCommit = repo.git('rev-parse', 'HEAD');
    repo.commit({ 'feature.ts': 'feature' });
    repo.git('switch', '--quiet', 'main');
    repo.commit({ 'a.ts': 'changed on main' });
    repo.git('switch', '--quiet', 'feature');

    const changes = await readChanges(repo);

    expect(changes.baseCommit).toBe(splitCommit);
    expect(changes.files.map(({ path }) => path)).toEqual(['feature.ts']);
  });

  it('includes uncommitted changes when the head is HEAD', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'old' });
    repo.write({ 'a.ts': 'new' });

    expect(await readTexts(repo, 'HEAD')).toEqual({ 'a.ts': 'new' });
  });

  it('reads files in a linked worktree', async () => {
    const repo = new TempRepo();
    repo.commit({ 'a.ts': 'old' });
    const worktreePath = join(createTempFolder(), 'worktree');
    repo.git('worktree', 'add', '--quiet', '-b', 'feature', worktreePath);
    repo.write({ 'a.ts': 'changed in the main worktree' });
    const target = { repoPath: worktreePath, baseRef: 'main', headRef: 'feature' };

    expect(await new GitCli().readChangedFiles(target)).toMatchObject({
      ok: true,
      value: { files: [] },
    });
  });

  it('handles unusual file names', async () => {
    const repo = createFeatureBranch();
    const files = {
      'with space.ts': '1',
      'ação.ts': '2',
      '-dash.ts': '3',
      ...outsideWindows({ 'new\nline.ts': '4', 'quo"te.ts': '5', '*.ts': '6' }),
    };
    repo.write(files);

    expect(await readTexts(repo)).toEqual(files);
  });

  it('keeps reading when a file has merge conflicts', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'base\n' });
    repo.commit({ 'a.ts': 'feature\n' });
    repo.git('switch', '--quiet', 'main');
    repo.commit({ 'a.ts': 'main\n' });
    repo.git('switch', '--quiet', 'feature');
    expect(() => repo.git('merge', 'main')).toThrow();

    expect((await readTexts(repo))['a.ts']).toContain('<<<<<<<');
  });

  it('never follows links', async () => {
    const secret = new TempRepo();
    secret.write({ secret: 'SECRET' });
    const repo = createFeatureBranch();
    repo.link('link', join(secret.path, 'secret'));
    repo.link('folder', secret.path);

    expect(await readTexts(repo)).toEqual({
      link: join(secret.path, 'secret'),
      folder: secret.path,
    });
  });

  it('does not read through a folder replaced by a link', async () => {
    const outside = new TempRepo();
    outside.write({ 'a.ts': 'SECRET' });
    const repo = createFeatureBranch({ 'src/a.ts': 'a' });
    repo.remove('src');
    repo.link('src', outside.path);

    expect(await readTexts(repo)).toEqual({ 'src/a.ts': null, src: outside.path });
  });

  it('skips nested projects', async () => {
    const repo = createFeatureBranch();
    repo.write({ 'nested/a.ts': 'a' });
    new TempRepo(join(repo.path, 'nested')).commit();

    expect(await readTexts(repo)).toEqual({});
  });
});

describe('readChangedFiles on another branch', () => {
  it('reads only what is committed there', async () => {
    const repo = createFeatureBranch({ 'a.ts': 'old', 'b.ts': 'b' });
    repo.remove('b.ts');
    repo.commit({ 'a.ts': 'new' });
    repo.git('switch', '--quiet', 'main');
    repo.write({ 'a.ts': 'uncommitted', 'untracked.ts': 'untracked' });

    expect(await readTexts(repo)).toEqual({ 'a.ts': 'new', 'b.ts': null });
  });
});

describe('file versions', () => {
  it('use the same hash on disk and in a commit', async () => {
    const repo = createFeatureBranch();
    repo.write({ 'a.ts': 'ação\n', empty: '' });
    repo.link('link', 'a.ts');
    const { files } = await readChanges(repo);

    const commit = repo.commit();
    const paths = files.map(({ path }) => path);
    const committed = await new GitCli().readFilesAtCommit({ repoPath: repo.path, commit, paths });

    expect(files.length).toBe(3);

    for (const { path, version } of files) expect(committed.get(path)).toEqual(version);
  });

  it('use the hash format of the project', async () => {
    const repo = new TempRepo();
    repo.remove('.git');
    repo.git('init', '--quiet', '--initial-branch=main', '--object-format=sha256');
    repo.git('config', 'user.name', 'Test');
    repo.git('config', 'user.email', 'test@example.com');
    repo.commit();
    repo.write({ 'a.ts': 'a' });

    const { files } = await readChanges(repo, 'main', 'main');

    expect(files[0]?.version?.contentHash).toBe(repo.git('hash-object', 'a.ts'));
  });

  it('have no text when the file is binary or too large', async () => {
    const repo = createFeatureBranch();
    repo.write({ image: Buffer.from([1, 0, 2]), large: 'x'.repeat(TWO_MEGABYTES + 1) });

    const { files } = await readChanges(repo);

    for (const { path, version } of files) {
      expect(version).toEqual({ contentHash: repo.git('hash-object', path), text: null });
    }

    expect(files).toHaveLength(2);
  });

  it('follow the line ending conversion of the project', async () => {
    const repo = createFeatureBranch({ '.gitattributes': '*.txt text\n', 'a.txt': 'one\n' });
    repo.write({ 'a.txt': 'one\r\ntwo\r\n', 'b.ts': 'one\r\n' });

    expect(await readTexts(repo)).toEqual({ 'a.txt': 'one\ntwo\n', 'b.ts': 'one\r\n' });
  });

  // Windows has no executable bit, so there the permissions cannot change.
  it.skipIf(IS_WINDOWS)('do not change when only the permissions change', async () => {
    const repo = createFeatureBranch({ 'a.sh': 'a' });
    repo.makeExecutable('a.sh');

    const { baseCommit, files } = await readChanges(repo);
    const committed = await new GitCli().readFilesAtCommit({
      repoPath: repo.path,
      commit: baseCommit,
      paths: ['a.sh'],
    });

    expect(files[0]?.version).toEqual(committed.get('a.sh'));
  });
});

describe('readChangedFiles errors', () => {
  it.each([
    [{ baseRef: 'unknown' }, 'base-ref-not-found'],
    [{ headRef: 'unknown' }, 'head-ref-not-found'],
    [{ baseRef: '--all' }, 'base-ref-not-found'],
    [{ baseRef: '' }, 'base-ref-not-found'],
    [{ headRef: 'main..feature' }, 'head-ref-not-found'],
    [{ repoPath: '/unknown' }, 'repo-not-found'],
  ])('rejects %j with %s', async (difference, error) => {
    const repo = createFeatureBranch();
    const target = { repoPath: repo.path, baseRef: 'main', headRef: 'feature', ...difference };

    expect(await new GitCli().readChangedFiles(target)).toEqual({ ok: false, error });
  });

  it('rejects branches with nothing in common', async () => {
    const repo = createFeatureBranch();
    repo.git('switch', '--quiet', '--orphan', 'unrelated');
    repo.commit({ 'unrelated.ts': 'unrelated' });
    const target = { repoPath: repo.path, baseRef: 'main', headRef: 'unrelated' };

    expect(await new GitCli().readChangedFiles(target)).toEqual({
      ok: false,
      error: 'no-common-ancestor',
    });
  });
});
