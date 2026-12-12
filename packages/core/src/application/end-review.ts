import type { Result } from '../domain/result.js';
import { endReview, type EndReviewError, type Review } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface EndReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
}

export interface EndReviewRequest {
  readonly reviewId: string;
  readonly allowUnsentComments: boolean;
}

export type EndReview = (
  request: EndReviewRequest,
) => Promise<Result<Review, ReviewNotFound | EndReviewError>>;

export function createEndReview({ reviews, clock }: EndReviewDependencies): EndReview {
  return ({ reviewId, allowUnsentComments }) => {
    const ending = { endedAt: clock.now(), allowUnsentComments };
    const markEnded = (review: Review) => endReview(review, ending);

    return reviews.update(reviewId, markEnded);
  };
}
