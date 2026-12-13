import { REVIEW_STATUS } from '../domain/review.js';
import type { ReviewRepository } from '../ports/review-repository.js';

export interface HasActiveReviewDependencies {
  readonly reviews: ReviewRepository;
}

// Whether any of the given reviews is still being done; a page opened for them can stop once none
// is. A review that does not exist is not being done.
export type HasActiveReview = (reviewIds: readonly string[]) => Promise<boolean>;

export function createHasActiveReview({ reviews }: HasActiveReviewDependencies): HasActiveReview {
  return async (reviewIds) => {
    for (const reviewId of reviewIds) {
      const review = await reviews.findById(reviewId);

      if (review?.status === REVIEW_STATUS.active) return true;
    }

    return false;
  };
}
