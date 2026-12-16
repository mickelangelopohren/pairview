import {
  deliverApproval,
  findUndeliveredRound,
  type Listener,
  type Listening,
  type NotListening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import type { Approval } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ListeningRepository } from '../ports/listening-repository.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface TakeApprovalDependencies {
  readonly reviews: ReviewRepository;
  readonly listenings: ListeningRepository;
  readonly clock: Clock;
}

export type TakeApprovalError = NotListening | ReviewNotFound;

export type TakeApproval = (
  listener: Listener,
) => Promise<Result<Approval | null, TakeApprovalError>>;

// The approval is the last thing a review delivers (ADR-006), so a round not delivered yet goes first.
export function createTakeApproval(dependencies: TakeApprovalDependencies): TakeApproval {
  const { reviews, listenings, clock } = dependencies;

  return async (listener) => {
    const current = await listenings.findActive(listener);

    if (current === null) return fail('not-listening');

    const review = await reviews.findById(current.reviewId);

    if (review === null) return fail('review-not-found');

    const hasUndeliveredRound = findUndeliveredRound(current, review) !== null;

    if (review.approval === null || hasUndeliveredRound) return succeed(null);

    const deliver = (listening: Listening) => deliverApproval(listening, clock.now());
    const delivered = await listenings.update(review.id, deliver);

    if (!delivered.ok) return succeed(null);

    return succeed(review.approval);
  };
}
