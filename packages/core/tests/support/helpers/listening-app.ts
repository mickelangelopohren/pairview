import { succeed, type Review } from '../../../src/index.js';
import { aReview, sent, TARGET } from '../fixtures/review-fixtures.js';
import { TestApp } from './test-app.js';

// A review whose first round was sent, stored as the use cases find it.
export async function appWithSentReview(): Promise<{ app: TestApp; review: Review }> {
  const app = new TestApp();
  const review = await app.reviews.findOrCreate(TARGET, () => sent(aReview()));

  return { app, review };
}

export async function sendNextRound(app: TestApp, reviewId: string): Promise<void> {
  await app.reviews.update(reviewId, (current) => succeed(sendOpenRound(current)));
}

function sendOpenRound(review: Review): Review {
  const number = review.sentRounds.length + 1;

  return sent(review, {
    roundId: review.openRound.id,
    nextRoundId: `round-${String(number + 1)}`,
    snapshotId: `snapshot-${String(number)}`,
  });
}
