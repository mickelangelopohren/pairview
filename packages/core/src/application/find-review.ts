import { fail, succeed, type Result } from '../domain/result.js';
import type { Review } from '../domain/review.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';

export interface FindReviewDependencies {
  readonly reviews: ReviewRepository;
}

export type FindReview = (reviewId: string) => Promise<Result<Review, ReviewNotFound>>;

export function createFindReview({ reviews }: FindReviewDependencies): FindReview {
  return async (reviewId) => {
    const review = await reviews.findById(reviewId);

    if (review === null) return fail('review-not-found');

    return succeed(review);
  };
}
