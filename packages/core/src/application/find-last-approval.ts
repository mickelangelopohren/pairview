import type { Approval, Review } from '../domain/review.js';
import type { ReviewRepository } from '../ports/review-repository.js';

export interface FindLastApprovalDependencies {
  readonly reviews: ReviewRepository;
}

export type FindLastApproval = (repoPath: string) => Promise<Approval | null>;

// Users tend to ask for the same next step, so the last approval of a project is offered again.
export function createFindLastApproval({
  reviews,
}: FindLastApprovalDependencies): FindLastApproval {
  return async (repoPath) => {
    const found = await reviews.findByRepo(repoPath);
    const approved = found.filter((review) => review.approval !== null);
    const newestFirst = approved.sort((first, second) => getEndTime(second) - getEndTime(first));

    return newestFirst[0]?.approval ?? null;
  };
}

function getEndTime({ endedAt }: Review): number {
  return endedAt?.getTime() ?? 0;
}
