import { fail, type Result } from '../domain/result.js';
import {
  sendReview,
  type FindRoundError,
  type Review,
  type ReviewEnded,
} from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { IdGenerator } from '../ports/id-generator.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';
import type { SnapshotStore } from '../ports/snapshot-store.js';

export interface SendReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly snapshots: SnapshotStore;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

export interface SendReviewRequest {
  readonly reviewId: string;
  readonly roundId: string;
  readonly snapshotId: string;
}

export type SendReviewError = ReviewNotFound | ReviewEnded | FindRoundError | 'snapshot-not-found';

export type SendReview = (request: SendReviewRequest) => Promise<Result<Review, SendReviewError>>;

export function createSendReview(dependencies: SendReviewDependencies): SendReview {
  const { reviews, snapshots, clock, ids } = dependencies;

  return async ({ reviewId, roundId, snapshotId }) => {
    const snapshot = await snapshots.findById(snapshotId);
    if (snapshot?.reviewId !== reviewId) return fail('snapshot-not-found');

    const round = { roundId, snapshotId, nextRoundId: ids.generate(), sentAt: clock.now() };
    const result = await reviews.update(reviewId, (review) => sendReview(review, round));
    if (result.ok) await deleteUnsentSnapshots(snapshots, result.value);

    return result;
  };
}

async function deleteUnsentSnapshots(snapshots: SnapshotStore, review: Review): Promise<void> {
  const sentSnapshotIds = review.sentRounds.map((round) => round.snapshotId);

  await snapshots.deleteAllExcept(review.id, sentSnapshotIds);
}
