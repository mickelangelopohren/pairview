import type { HasActiveReview } from '@pairview/core';

export interface ReviewsEndLimits {
  readonly checkMs: number;
  // How long no review must be active before the page stops, so the page can say it is closing.
  readonly graceMs: number;
}

export interface ReviewsEndWatch {
  stop(): void;
}

// Reviews also end through the MCP server, another process, so the page checks the database.
export function watchReviewsEnd(
  hasActiveReview: HasActiveReview,
  limits: ReviewsEndLimits,
  onReviewsEnd: () => void,
): ReviewsEndWatch {
  const watcher = new ReviewsEndWatcher(hasActiveReview, limits, onReviewsEnd);

  watcher.scheduleCheck();

  return watcher;
}

// Each check schedules the next one, so a slow check never overlaps another.
class ReviewsEndWatcher implements ReviewsEndWatch {
  private noneActiveSince: number | null = null;
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    private readonly hasActiveReview: HasActiveReview,
    private readonly limits: ReviewsEndLimits,
    private readonly onReviewsEnd: () => void,
  ) {}

  scheduleCheck(): void {
    if (this.stopped) return;

    this.timer = setTimeout(() => void this.check(), this.limits.checkMs);
  }

  stop(): void {
    this.stopped = true;

    if (this.timer !== null) clearTimeout(this.timer);
  }

  private async check(): Promise<void> {
    const hasActive = await this.readHasActive();

    if (this.stopped) return;

    if (hasActive) {
      this.noneActiveSince = null;
      this.scheduleCheck();

      return;
    }

    this.noneActiveSince ??= Date.now();

    const noneActiveMs = Date.now() - this.noneActiveSince;

    if (noneActiveMs < this.limits.graceMs) {
      this.scheduleCheck();

      return;
    }

    this.stop();
    this.onReviewsEnd();
  }

  // A database the page cannot read now is no reason to stop: the next check tries again.
  private async readHasActive(): Promise<boolean> {
    try {
      return await this.hasActiveReview();
    } catch {
      return true;
    }
  }
}
