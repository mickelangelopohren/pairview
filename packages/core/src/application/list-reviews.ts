import type { Approval, Review, ReviewStatus } from '../domain/review.js';
import type { SentRound } from '../domain/round.js';
import type { ReviewRepository } from '../ports/review-repository.js';

export interface ListReviewsDependencies {
  readonly reviews: ReviewRepository;
}

export interface ReviewSummary {
  readonly id: string;
  readonly baseRef: string;
  readonly headRef: string;
  // Ended reviews are listed too (ADR-004), so an agent can tell which one is still going.
  readonly status: ReviewStatus;
  readonly endedAt: Date | null;
  readonly approval: Approval | null;
  readonly openRoundNumber: number;
  readonly sentRounds: readonly SentRoundSummary[];
}

export interface SentRoundSummary {
  readonly id: string;
  readonly number: number;
  readonly sentAt: Date;
  readonly commentCount: number;
}

export type ListReviews = (repoPath: string) => Promise<readonly ReviewSummary[]>;

// What an agent needs to find the review it works on, most recently active first.
export function createListReviews({ reviews }: ListReviewsDependencies): ListReviews {
  return async (repoPath) => {
    const found = await reviews.findByRepo(repoPath);
    const newestFirst = [...found].sort((first, second) => compareActivity(second, first));

    return newestFirst.map(summarizeReview);
  };
}

function summarizeReview(review: Review): ReviewSummary {
  return {
    id: review.id,
    baseRef: review.baseRef,
    headRef: review.headRef,
    status: review.status,
    endedAt: review.endedAt,
    approval: review.approval,
    openRoundNumber: review.openRound.number,
    sentRounds: review.sentRounds.map(summarizeRound),
  };
}

function summarizeRound(round: SentRound): SentRoundSummary {
  return {
    id: round.id,
    number: round.number,
    sentAt: round.sentAt,
    commentCount: round.comments.length,
  };
}

function compareActivity(first: Review, second: Review): number {
  return findLastActivity(first).getTime() - findLastActivity(second).getTime();
}

// When the last round was sent, or when the review started if no round was sent yet.
function findLastActivity(review: Review): Date {
  return review.sentRounds.at(-1)?.sentAt ?? review.createdAt;
}
