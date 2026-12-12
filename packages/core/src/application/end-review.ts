import { stopListening, type Listening } from '../domain/listening.js';
import { succeed, type Result } from '../domain/result.js';
import { endReview, type EndReviewError, type Review } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ListeningRepository } from '../ports/listening-repository.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface EndReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly listenings: ListeningRepository;
  readonly clock: Clock;
}

export interface EndReviewRequest {
  readonly reviewId: string;
  readonly allowUnsentComments: boolean;
}

export type EndReview = (
  request: EndReviewRequest,
) => Promise<Result<Review, ReviewNotFound | EndReviewError>>;

// An ended review has nothing more to deliver, so whoever listens to it stops.
export function createEndReview({ reviews, listenings, clock }: EndReviewDependencies): EndReview {
  return async ({ reviewId, allowUnsentComments }) => {
    const now = clock.now();
    const ending = { endedAt: now, allowUnsentComments };
    const markEnded = (review: Review) => endReview(review, ending);
    const stop = (listening: Listening) => succeed(stopListening(listening, now));

    const result = await reviews.update(reviewId, markEnded);

    if (result.ok) await listenings.update(reviewId, stop);

    return result;
  };
}
