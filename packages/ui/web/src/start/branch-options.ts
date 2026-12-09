import type { RefsResponse } from '@pairview/shared';

// Git's name for the current commit, used when no branch is checked out.
const DETACHED_HEAD = 'HEAD';

export interface BranchOptions {
  readonly heads: readonly string[];
  readonly bases: readonly string[];
  readonly currentHead: string;
}

// The first option of each list is the one selected by default.
export function listBranchOptions(refs: RefsResponse): BranchOptions {
  const { localBranches, remoteBranches, currentBranch, defaultBase } = refs;
  const currentHead = currentBranch ?? DETACHED_HEAD;
  const heads = unique([currentHead, ...localBranches, ...remoteBranches]);
  const preferredBases = defaultBase === null ? [] : [defaultBase];
  const otherBranches = localBranches.filter((branch) => branch !== currentBranch);
  const bases = unique([...preferredBases, ...remoteBranches, ...otherBranches, ...localBranches]);

  return { heads, bases, currentHead };
}

function unique(names: readonly string[]): readonly string[] {
  return [...new Set(names)];
}
