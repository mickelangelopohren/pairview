import { describe, expect, it } from 'vitest';
import { listBranchOptions } from '../../../src/start/branch-options.js';

const refs = {
  localBranches: ['feature', 'main'],
  remoteBranches: ['origin/main'],
  currentBranch: 'feature',
  defaultBase: 'origin/main',
};

describe('listBranchOptions', () => {
  it('starts with the current branch and the default base', () => {
    const { heads, bases } = listBranchOptions(refs);

    expect(heads).toEqual(['feature', 'main', 'origin/main']);
    expect(bases).toEqual(['origin/main', 'main', 'feature']);
  });

  it('does not compare the current branch with itself by default', () => {
    const { bases } = listBranchOptions({ ...refs, remoteBranches: [], defaultBase: null });

    expect(bases).toEqual(['main', 'feature']);
  });

  it('offers the current commit when no branch is checked out', () => {
    const { heads } = listBranchOptions({ ...refs, currentBranch: null });

    expect(heads[0]).toBe('HEAD');
  });
});
