import { promisify } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { runGit } from '../../src/run-git.js';

const runFile = vi.hoisted(() => vi.fn());

// promisify(execFile) calls the version Node keeps under promisify.custom.
vi.mock('node:child_process', () => ({
  execFile: Object.assign(vi.fn(), { [promisify.custom]: runFile }),
}));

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
});
