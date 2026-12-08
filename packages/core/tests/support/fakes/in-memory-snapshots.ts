import type { Snapshot, SnapshotStore } from '../../../src/index.js';

export class InMemorySnapshots implements SnapshotStore {
  private snapshots: readonly Snapshot[] = [];

  get all(): readonly Snapshot[] {
    return this.snapshots;
  }

  save(snapshot: Snapshot): Promise<void> {
    this.snapshots = [...this.snapshots, snapshot];
    return Promise.resolve();
  }

  findById(snapshotId: string): Promise<Snapshot | null> {
    return Promise.resolve(this.snapshots.find(({ id }) => id === snapshotId) ?? null);
  }

  deleteAllExcept(reviewId: string, snapshotIdsToKeep: readonly string[]): Promise<void> {
    this.snapshots = this.snapshots.filter(
      (snapshot) => snapshot.reviewId !== reviewId || snapshotIdsToKeep.includes(snapshot.id),
    );
    return Promise.resolve();
  }
}
