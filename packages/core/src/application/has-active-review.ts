import type { ReviewRepository } from '../ports/review-repository.js';

export interface HasActiveReviewDependencies {
  readonly reviews: ReviewRepository;
}

// Whether any project still has a review to do; Pairview can stop once none has.
export type HasActiveReview = () => Promise<boolean>;

export function createHasActiveReview({ reviews }: HasActiveReviewDependencies): HasActiveReview {
  return () => reviews.hasActive();
}
