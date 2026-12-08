import { fail, succeed, type Result } from '../domain/result.js';
import type { Review } from '../domain/review.js';
import type { SentRound } from '../domain/round.js';
import type { ReviewNotFound, ReviewRepository } from '../ports/review-repository.js';
import { formatForAgent } from './format-for-agent.js';

export interface ExportForAgentDependencies {
  readonly reviews: ReviewRepository;
}

export interface ExportForAgentRequest {
  readonly reviewId: string;
  readonly roundId?: string;
}

export type FindSentRoundError = 'no-sent-round' | 'round-not-sent' | 'round-not-found';

export type ExportForAgent = (
  request: ExportForAgentRequest,
) => Promise<Result<string, ReviewNotFound | FindSentRoundError>>;

export function createExportForAgent({ reviews }: ExportForAgentDependencies): ExportForAgent {
  return async ({ reviewId, roundId }) => {
    const review = await reviews.findById(reviewId);
    if (review === null) return fail('review-not-found');

    const round = roundId === undefined ? findLastRound(review) : findRound(review, roundId);
    if (!round.ok) return round;

    const text = formatForAgent(review, round.value);
    return succeed(text);
  };
}

function findLastRound(review: Review): Result<SentRound, FindSentRoundError> {
  const lastRound = review.sentRounds.at(-1);
  if (lastRound === undefined) return fail('no-sent-round');

  return succeed(lastRound);
}

function findRound(review: Review, roundId: string): Result<SentRound, FindSentRoundError> {
  if (review.openRound.id === roundId) return fail('round-not-sent');

  const sentRound = review.sentRounds.find((round) => round.id === roundId);
  if (sentRound === undefined) return fail('round-not-found');

  return succeed(sentRound);
}
