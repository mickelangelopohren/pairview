import type { ContentHash } from './file-state.js';

export interface SnapshotFile {
  readonly path: string;
  readonly contentHash: ContentHash;
  readonly content: Uint8Array | null;
}

export interface ChangedFiles {
  readonly baseCommit: string;
  readonly files: readonly SnapshotFile[];
}

export interface Snapshot extends ChangedFiles {
  readonly id: string;
  readonly reviewId: string;
  readonly takenAt: Date;
}
