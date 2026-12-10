import type { Result } from '../domain/result.js';
import type { Review, ReviewTarget } from '../domain/review.js';

export type ReviewNotFound = 'review-not-found';

// Implementations must make findOrCreate and update atomic. Otherwise two simultaneous actions,
// such as marking two files as viewed, could overwrite each other.
export interface ReviewRepository {
  findById(reviewId: string): Promise<Review | null>;
  findByRepo(repoPath: string): Promise<readonly Review[]>;
  findOrCreate(target: ReviewTarget, create: () => Review): Promise<Review>;
  update<Failure>(
    reviewId: string,
    change: (review: Review) => Result<Review, Failure>,
  ): Promise<Result<Review, Failure | ReviewNotFound>>;
}
