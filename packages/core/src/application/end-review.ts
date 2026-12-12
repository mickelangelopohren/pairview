import type { Result } from '../domain/result.js';
import { endReview, type Review, type UnsentComments } from '../domain/review.js';
import type { Clock } from '../ports/clock.js';
import type { ReviewChangeError, ReviewRepository } from '../ports/review-repository.js';

export interface EndReviewDependencies {
  readonly reviews: ReviewRepository;
  readonly clock: Clock;
}

export interface EndReviewRequest {
  readonly reviewId: string;
  // True once the user agreed to end a review with unsent comments, or turned the question off.
  readonly confirmed: boolean;
}

export type EndReview = (
  request: EndReviewRequest,
) => Promise<Result<Review, ReviewChangeError | UnsentComments>>;

export function createEndReview({ reviews, clock }: EndReviewDependencies): EndReview {
  return ({ reviewId, confirmed }) => {
    const ending = { endedAt: clock.now(), confirmed };

    return reviews.update(reviewId, (review) => endReview(review, ending));
  };
}
