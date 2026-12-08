import type { Review } from '../domain/review.js';
import type { ChangedFiles, Snapshot } from '../domain/snapshot.js';
import type { Clock } from '../ports/clock.js';
import type { GitPort } from '../ports/git-port.js';
import type { IdGenerator } from '../ports/id-generator.js';
import type { ReviewRepository } from '../ports/review-repository.js';
import type { SnapshotStore } from '../ports/snapshot-store.js';

interface TakeSnapshotDependencies {
  readonly snapshots: SnapshotStore;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export interface LoadReviewDependencies extends TakeSnapshotDependencies {
  readonly git: GitPort;
  readonly reviews: ReviewRepository;
}

export interface LoadedReview {
  readonly review: Review;
  readonly snapshot: Snapshot;
}

export async function takeSnapshot(
  { snapshots, clock, ids }: TakeSnapshotDependencies,
  review: Review,
  changedFiles: ChangedFiles,
): Promise<LoadedReview> {
  const snapshot: Snapshot = {
    ...changedFiles,
    id: ids.generate(),
    reviewId: review.id,
    takenAt: clock.now(),
  };
  await snapshots.save(snapshot);

  return { review, snapshot };
}
