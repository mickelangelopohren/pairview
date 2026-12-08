import type { Snapshot } from '../domain/snapshot.js';

export interface SnapshotStore {
  save(snapshot: Snapshot): Promise<void>;
  findById(snapshotId: string): Promise<Snapshot | null>;
  deleteAllExcept(reviewId: string, snapshotIdsToKeep: readonly string[]): Promise<void>;
}
