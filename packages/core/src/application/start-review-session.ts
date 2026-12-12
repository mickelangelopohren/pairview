import type { Listener, Listening } from '../domain/listening.js';
import { fail, succeed, type Result } from '../domain/result.js';
import type { Review, ReviewEnded, ReviewTarget } from '../domain/review.js';
import type { CompareError } from '../ports/git-port.js';
import type { ListeningRepository } from '../ports/listening-repository.js';
import type { ReviewNotFound } from '../ports/review-repository.js';
import { createOpenReview } from './open-review.js';
import { createStartListening } from './start-listening.js';
import type { LoadReviewDependencies } from './take-snapshot.js';

export interface StartReviewSessionDependencies extends LoadReviewDependencies {
  readonly listenings: ListeningRepository;
}

// A ref left out is the project's current branch (head) or its default base.
export interface StartReviewSessionRequest {
  readonly repoPath: string;
  readonly baseRef: string | null;
  readonly headRef: string | null;
  readonly listener: Listener;
}

export interface ReviewSession {
  readonly review: Review;
  readonly listening: Listening;
}

export type NoBaseRef = 'no-base-ref';
export type NoHeadRef = 'no-head-ref';
export type StartReviewSessionError =
  CompareError | NoBaseRef | NoHeadRef | ReviewNotFound | ReviewEnded;

export type StartReviewSession = (
  request: StartReviewSessionRequest,
) => Promise<Result<ReviewSession, StartReviewSessionError>>;

// Opens the active review of the target, or a new one, and makes the session listen to it.
export function createStartReviewSession(
  dependencies: StartReviewSessionDependencies,
): StartReviewSession {
  const openReview = createOpenReview(dependencies);
  const startListening = createStartListening(dependencies);

  return async (request) => {
    const target = await findTarget(dependencies, request);

    if (!target.ok) return target;

    const opened = await openReview(target.value);

    if (!opened.ok) return opened;

    const { review } = opened.value;
    const listening = await startListening({ reviewId: review.id, listener: request.listener });

    if (!listening.ok) return listening;

    return succeed({ review, listening: listening.value });
  };
}

async function findTarget(
  { git }: StartReviewSessionDependencies,
  { repoPath, baseRef, headRef }: StartReviewSessionRequest,
): Promise<Result<ReviewTarget, CompareError | NoBaseRef | NoHeadRef>> {
  if (baseRef !== null && headRef !== null) return succeed({ repoPath, baseRef, headRef });

  const refs = await git.listRefs(repoPath);

  if (!refs.ok) return refs;

  const base = baseRef ?? refs.value.defaultBase;
  const head = headRef ?? refs.value.currentBranch;

  if (base === null) return fail('no-base-ref');

  if (head === null) return fail('no-head-ref');

  return succeed({ repoPath, baseRef: base, headRef: head });
}
