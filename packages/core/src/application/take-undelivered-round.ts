import {
  deliverRound,
  findUndeliveredRound,
  type Listener,
  type Listening,
  type NotListening,
} from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import { isApproved, isEnded, type ReviewEnded } from '../domain/review.js';
import type { SentRound } from '../domain/round.js';
import type { ListeningRepository } from '../ports/listening-repository.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface TakeUndeliveredRoundDependencies {
  readonly reviews: ReviewRepository;
  readonly listenings: ListeningRepository;
}

export interface DeliveredRound {
  readonly reviewId: string;
  readonly round: SentRound;
}

export type TakeUndeliveredRoundError = NotListening | ReviewNotFound | ReviewEnded;

export type TakeUndeliveredRound = (
  listener: Listener,
) => Promise<Result<DeliveredRound | null, TakeUndeliveredRoundError>>;

export function createTakeUndeliveredRound(
  dependencies: TakeUndeliveredRoundDependencies,
): TakeUndeliveredRound {
  const { reviews, listenings } = dependencies;

  return async (listener) => {
    const current = await listenings.findActive(listener);
    if (current === null) return fail('not-listening');

    const review = await reviews.findById(current.reviewId);
    if (review === null) return fail('review-not-found');

    const endedWithoutApproval = isEnded(review) && !isApproved(review);
    if (endedWithoutApproval) return fail('review-ended');

    const round = findUndeliveredRound(current, review);
    if (round === null) return succeed(null);

    const deliver = (listening: Listening) => deliverRound(listening, round);
    const delivered = await listenings.update(review.id, deliver);
    if (!delivered.ok) return succeed(null);

    return succeed({ reviewId: review.id, round });
  };
}
