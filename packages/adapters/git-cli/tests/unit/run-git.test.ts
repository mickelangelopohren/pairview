import { promisify } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { GitUnavailableError } from '../../src/git-unavailable-error.js';
import { runGit, tryGitText } from '../../src/run-git.js';

const runFile = vi.hoisted(() => vi.fn());

// promisify(execFile) calls the version Node keeps under promisify.custom.
vi.mock('node:child_process', () => ({
  execFile: Object.assign(vi.fn(), { [promisify.custom]: runFile }),
}));

function createStartFailure(code: string): Error {
  return Object.assign(new Error(`spawn git ${code}`), { code, syscall: 'spawn git' });
}

describe('runGit', () => {
  it('opens no window on Windows', async () => {
    const finished = Promise.resolve({ stdout: Buffer.from('') });
    runFile.mockReturnValue(Object.assign(finished, { child: {} }));

    await runGit('project', ['status']);

    expect(runFile).toHaveBeenCalledWith(
      'git',
      ['-C', 'project', 'status'],
      expect.objectContaining({ windowsHide: true }),
    );
  });

  it.each([
    ['is missing', 'ENOENT', 'could not find it. Install git'],
    [
      'is denied',
      'EACCES',
      'the system denied access to it (EACCES): your account has no permission',
    ],
    [
      'fails to start for no clear reason',
      'UNKNOWN',
      'the system could not start it and gave no clear reason (spawn git UNKNOWN).',
    ],
  ])('says so in plain words when git %s', async (_case, code, message) => {
    const failed = Promise.reject(createStartFailure(code));
    runFile.mockReturnValue(Object.assign(failed, { child: {} }));

    const run = runGit('project', ['status']);

    await expect(run).rejects.toThrow(`Pairview needs git, but ${message}`);
    await expect(run).rejects.toBeInstanceOf(GitUnavailableError);
  });

  // As Windows does for a blocked program.
  it('says access was denied when starting git throws', async () => {
    runFile.mockImplementation(() => {
      throw createStartFailure('EPERM');
    });

    const run = runGit('project', ['status']);

    await expect(run).rejects.toThrow(
      'Pairview needs git, but the system denied access to it (EPERM)',
    );
  });

  it('does not take a git that cannot run for a folder outside git', async () => {
    const failed = Promise.reject(createStartFailure('ENOENT'));
    runFile.mockReturnValue(Object.assign(failed, { child: {} }));

    const run = tryGitText('project', ['rev-parse']);

    await expect(run).rejects.toBeInstanceOf(GitUnavailableError);
  });
});
