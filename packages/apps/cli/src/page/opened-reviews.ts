// The reviews this page has shown. A page started for a review stops once all of them have ended,
// so reviews left active elsewhere never keep it running.
export class OpenedReviews {
  private readonly reviewIds = new Set<string>();

  add(reviewId: string): void {
    this.reviewIds.add(reviewId);
  }

  list(): readonly string[] {
    return [...this.reviewIds];
  }
}

// Whether any review this page has shown is still being done.
export type HasOpenedReviewActive = () => Promise<boolean>;
