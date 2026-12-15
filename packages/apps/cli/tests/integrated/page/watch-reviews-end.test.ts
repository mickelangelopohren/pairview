import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchReviewsEnd, type ReviewsEndWatch } from '../../../src/page/watch-reviews-end.js';

const LIMITS = Object.freeze({ checkMs: 1000, graceMs: 5000 });
const HOUR_MS = 3_600_000;

// Stands in for the database: says whether a review is active, and counts the ends it saw.
class TestReviews {
  hasActive = true;
  failsToRead = false;
  readMs = 0;
  ends = 0;

  watch(): ReviewsEndWatch {
    return watchReviewsEnd(
      () => this.read(),
      LIMITS,
      () => {
        this.ends += 1;
      },
    );
  }

  private async read(): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, this.readMs));

    if (this.failsToRead) throw new Error('locked');

    return this.hasActive;
  }
}

async function waitSeconds(seconds: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(seconds * 1000);
}

describe('watchReviewsEnd', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the page while a review is active', async () => {
    const reviews = new TestReviews();
    reviews.watch();

    await waitSeconds(60);

    expect(reviews.ends).toBe(0);
  });

  it('stops the page once no review was active for the grace time', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.hasActive = false;

    await waitSeconds(7);

    expect(reviews.ends).toBe(1);
  });

  it('waits out the grace time before stopping the page', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.hasActive = false;

    await waitSeconds(5);

    expect(reviews.ends).toBe(0);
  });

  it('waits out the grace time when the wall clock jumps ahead', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.hasActive = false;
    await waitSeconds(2);

    vi.setSystemTime(Date.now() + HOUR_MS);
    await waitSeconds(3);

    expect(reviews.ends).toBe(0);
  });

  it('starts the grace time over when a review is started in it', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.hasActive = false;
    await waitSeconds(4);
    reviews.hasActive = true;
    await waitSeconds(1);
    reviews.hasActive = false;

    await waitSeconds(5);

    expect(reviews.ends).toBe(0);
  });

  it('stops the page only once', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.hasActive = false;

    await waitSeconds(60);

    expect(reviews.ends).toBe(1);
  });

  it('keeps the page while the database cannot be read', async () => {
    const reviews = new TestReviews();
    reviews.watch();
    reviews.failsToRead = true;

    await waitSeconds(60);

    expect(reviews.ends).toBe(0);
  });

  it('checks no more once stopped', async () => {
    const reviews = new TestReviews();
    const watch = reviews.watch();
    reviews.hasActive = false;

    watch.stop();
    await waitSeconds(60);

    expect(reviews.ends).toBe(0);
  });

  it('does not stop the page when stopped during a check', async () => {
    const reviews = new TestReviews();
    reviews.readMs = 500;
    const watch = reviews.watch();
    reviews.hasActive = false;
    await waitSeconds(7.2);

    watch.stop();
    await waitSeconds(60);

    expect(reviews.ends).toBe(0);
  });
});
