import { fail, succeed, type Result } from '../domain/result.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';
import type { SnapshotStore } from '../ports/snapshot-store.js';
import type { LoadedReview } from './take-snapshot.js';

export interface FindLoadedReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly snapshots: SnapshotStore;
}

export interface LoadedReviewIds {
  readonly reviewId: string;
  readonly snapshotId: string;
}

export type FindLoadedReviewError = ReviewNotFound | 'snapshot-not-found';

export async function findLoadedReview(
  { reviews, snapshots }: FindLoadedReviewDependencies,
  { reviewId, snapshotId }: LoadedReviewIds,
): Promise<Result<LoadedReview, FindLoadedReviewError>> {
  const review = await reviews.findById(reviewId);
  if (review === null) return fail('review-not-found');

  const snapshot = await snapshots.findById(snapshotId);
  if (snapshot?.reviewId !== reviewId) return fail('snapshot-not-found');

  return succeed({ review, snapshot });
}
