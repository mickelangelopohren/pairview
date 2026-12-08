import { succeed, type Result } from '../domain/result.js';
import { startReview, type ReviewTarget } from '../domain/review.js';
import type { CompareError } from '../ports/git-port.js';
import { takeSnapshot, type LoadedReview, type LoadReviewDependencies } from './take-snapshot.js';

export type OpenReview = (target: ReviewTarget) => Promise<Result<LoadedReview, CompareError>>;

export function createOpenReview(dependencies: LoadReviewDependencies): OpenReview {
  const { git, reviews, clock, ids } = dependencies;

  return async (target) => {
    const changedFiles = await git.readChangedFiles(target);
    if (!changedFiles.ok) return changedFiles;

    const newReview = {
      ...target,
      id: ids.generate(),
      firstRoundId: ids.generate(),
      startedAt: clock.now(),
    };
    const review = await reviews.findOrCreate(target, () => startReview(newReview));
    const loadedReview = await takeSnapshot(dependencies, review, changedFiles.value);

    return succeed(loadedReview);
  };
}
