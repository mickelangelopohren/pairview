import { tmpdir } from 'node:os';
import { realpathSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { findRepoRoot, isRepository } from '../../src/repository.js';
import { tryGitText } from '../../src/run-git.js';

vi.mock('../../src/run-git.js', () => ({ tryGitText: vi.fn() }));

const folder = realpathSync(tmpdir());
// Stands in for Git on Windows, which spells a folder differently from Node.
const spelledByGit = `${folder}/./`;

describe('a top folder that git spells differently', () => {
  it('is still recognised as a repository', async () => {
    vi.mocked(tryGitText).mockResolvedValue(spelledByGit);

    expect(await isRepository(folder)).toBe(true);
  });

  it('is returned as Node spells it', async () => {
    vi.mocked(tryGitText).mockResolvedValue(spelledByGit);

    expect(await findRepoRoot(folder)).toEqual({ ok: true, value: folder });
  });
});
