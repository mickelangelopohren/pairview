import { describe, expect, it } from 'vitest';
import { startReview } from '../../../src/domain/review.js';
import type { Review } from '../../../src/index.js';
import {
  aReview,
  aReviewWithComment,
  approved,
  ENDED_AT,
  ended,
  SENT_AT,
  sent,
  TARGET,
} from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const LATER = new Date('2026-01-02T09:00:00Z');
const LATEST = new Date('2026-01-03T09:00:00Z');

function aReviewOf(headRef: string, startedAt: Date, repoPath = TARGET.repoPath): Review {
  return startReview({
    ...TARGET,
    repoPath,
    headRef,
    id: `review-${headRef}`,
    firstRoundId: `round-${headRef}`,
    startedAt,
  });
}

async function appWith(...reviews: Review[]): Promise<TestApp> {
  const app = new TestApp();

  for (const review of reviews) await app.reviews.findOrCreate(review, () => review);

  return app;
}

async function listIds(app: TestApp): Promise<readonly string[]> {
  const summaries = await app.listReviews(TARGET.repoPath);

  return summaries.map((summary) => summary.id);
}

describe('listReviews', () => {
  it('lists nothing for a project with no reviews', async () => {
    const app = await appWith();

    expect(await app.listReviews(TARGET.repoPath)).toEqual([]);
  });

  it('lists only the reviews of the project', async () => {
    const app = await appWith(aReview(), aReviewOf('feature/other', LATER, '/projects/blog'));

    expect(await listIds(app)).toEqual(['review-1']);
  });

  it('says what each review compares and which round is being written', async () => {
    const app = await appWith(sent(aReviewWithComment()));

    expect(await app.listReviews(TARGET.repoPath)).toEqual([
      {
        id: 'review-1',
        baseRef: 'origin/develop',
        headRef: 'feature/cart',
        status: 'active',
        endedAt: null,
        approval: null,
        openRoundNumber: 2,
        sentRounds: [{ id: 'round-1', number: 1, sentAt: SENT_AT, commentCount: 1 }],
      },
    ]);
  });

  it('lists an ended review, with when it ended', async () => {
    const app = await appWith(ended(aReview()));

    const [summary] = await app.listReviews(TARGET.repoPath);

    expect(summary).toMatchObject({ status: 'ended', endedAt: ENDED_AT });
  });

  it('says which reviews the user approved, and what they wrote', async () => {
    const app = await appWith(approved(aReview(), 'Open the PR'));

    const [summary] = await app.listReviews(TARGET.repoPath);

    expect(summary).toMatchObject({ status: 'ended', approval: { message: 'Open the PR' } });
  });

  it('lists a review with no round sent yet', async () => {
    const app = await appWith(aReviewWithComment());

    const [summary] = await app.listReviews(TARGET.repoPath);

    expect(summary).toMatchObject({ openRoundNumber: 1, sentRounds: [] });
  });

  it('lists first the review whose round was sent last', async () => {
    const sentEarly = sent(aReviewOf('feature/early', LATER), { sentAt: LATER });
    const sentLate = sent(aReviewOf('feature/late', LATER), { sentAt: LATEST });
    const app = await appWith(sentEarly, sentLate);

    expect(await listIds(app)).toEqual(['review-feature/late', 'review-feature/early']);
  });

  it('counts a review with no round sent from when it started', async () => {
    const sentReview = sent(aReviewOf('feature/sent', SENT_AT), { sentAt: LATER });
    const startedAfter = aReviewOf('feature/new', LATEST);
    const app = await appWith(sentReview, startedAfter);

    expect(await listIds(app)).toEqual(['review-feature/new', 'review-feature/sent']);
  });
});
