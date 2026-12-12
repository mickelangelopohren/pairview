import { fail, succeed, type Result } from '../domain/result.js';
import { isEnded, type ReadOnlyReview } from '../domain/review.js';
import type { CompareError } from '../ports/git-port.js';
import type { ReviewNotFound } from '../ports/review-repository.js';
import { takeSnapshot, type LoadedReview, type LoadReviewDependencies } from './take-snapshot.js';

export type RefreshReview = (
  reviewId: string,
) => Promise<Result<LoadedReview, CompareError | ReviewNotFound | ReadOnlyReview>>;

export function createRefreshReview(dependencies: LoadReviewDependencies): RefreshReview {
  const { git, reviews } = dependencies;

  return async (reviewId) => {
    const review = await reviews.findById(reviewId);
    if (review === null) return fail('review-not-found');
    if (isEnded(review)) return fail('review-ended');

    const changedFiles = await git.readChangedFiles(review);
    if (!changedFiles.ok) return changedFiles;

    const loadedReview = await takeSnapshot(dependencies, review, changedFiles.value);

    return succeed(loadedReview);
  };
}
