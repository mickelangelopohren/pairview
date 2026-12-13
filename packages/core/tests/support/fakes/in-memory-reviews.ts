import {
  fail,
  type Result,
  type Review,
  type ReviewNotFound,
  type ReviewRepository,
  type ReviewTarget,
  REVIEW_STATUS,
} from '../../../src/index.js';

export class InMemoryReviews implements ReviewRepository {
  private readonly reviews = new Map<string, Review>();

  get all(): readonly Review[] {
    return [...this.reviews.values()];
  }

  findById(reviewId: string): Promise<Review | null> {
    return Promise.resolve(this.reviews.get(reviewId) ?? null);
  }

  findByRepo(repoPath: string): Promise<readonly Review[]> {
    return Promise.resolve(this.all.filter((review) => review.repoPath === repoPath));
  }

  hasActive(): Promise<boolean> {
    return Promise.resolve(this.all.some((review) => review.status === REVIEW_STATUS.active));
  }

  findOrCreate(target: ReviewTarget, create: () => Review): Promise<Review> {
    const review = this.all.find((existing) => isActiveFor(existing, target)) ?? create();
    this.reviews.set(review.id, review);
    return Promise.resolve(review);
  }

  update<Failure>(
    reviewId: string,
    change: (review: Review) => Result<Review, Failure>,
  ): Promise<Result<Review, Failure | ReviewNotFound>> {
    const review = this.reviews.get(reviewId);
    if (review === undefined) return Promise.resolve(fail('review-not-found'));

    const result = change(review);
    if (result.ok) this.reviews.set(reviewId, result.value);
    return Promise.resolve(result);
  }
}

function isActiveFor(review: Review, target: ReviewTarget): boolean {
  return (
    review.status === REVIEW_STATUS.active &&
    review.repoPath === target.repoPath &&
    review.baseRef === target.baseRef &&
    review.headRef === target.headRef
  );
}
