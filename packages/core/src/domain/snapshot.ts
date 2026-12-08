import type { FileVersion } from './file-version.js';

export interface SnapshotFile {
  readonly path: string;
  // A deleted file has no version.
  readonly version: FileVersion | null;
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
