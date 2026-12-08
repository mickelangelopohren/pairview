import type { ChangedFiles } from '../../../src/index.js';

export const FIRST_CHANGES: ChangedFiles = {
  baseCommit: 'base-commit',
  files: [{ path: 'src/cart.ts', contentHash: 'hash-1', content: new Uint8Array([1]) }],
};

export const LATER_CHANGES: ChangedFiles = {
  baseCommit: 'base-commit',
  files: [{ path: 'src/cart.ts', contentHash: 'hash-2', content: new Uint8Array([2]) }],
};
