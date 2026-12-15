import { describe, expect, it } from 'vitest';
import type { Review } from '../../../src/index.js';
import { approved, aReview, ended, TARGET } from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

const EARLY = new Date('2026-01-02T09:00:00Z');
const LATE = new Date('2026-01-03T09:00:00Z');

async function appWith(...reviews: Review[]): Promise<TestApp> {
  const app = new TestApp();

  for (const review of reviews) await app.reviews.findOrCreate(review, () => review);

  return app;
}

function anApprovalAt(endedAt: Date, message: string): Review {
  return { ...approved(aReview(), message), id: `review-${message}`, endedAt };
}

describe('findLastApproval', () => {
  it('finds nothing when no review of the project was approved', async () => {
    const app = await appWith(ended(aReview()));

    expect(await app.findLastApproval(TARGET.repoPath)).toBeNull();
  });

  it('finds the latest approval, whatever the order they are stored in', async () => {
    const app = await appWith(anApprovalAt(LATE, 'late'), anApprovalAt(EARLY, 'early'));

    expect(await app.findLastApproval(TARGET.repoPath)).toEqual({ message: 'late' });
  });

  it('passes over a later review that ended without an approval', async () => {
    const endedLater = { ...ended(aReview()), endedAt: LATE };
    const app = await appWith(anApprovalAt(EARLY, 'early'), endedLater);

    expect(await app.findLastApproval(TARGET.repoPath)).toEqual({ message: 'early' });
  });

  it('leaves out the approvals of other projects', async () => {
    const app = await appWith({ ...approved(aReview()), repoPath: '/projects/blog' });

    expect(await app.findLastApproval(TARGET.repoPath)).toBeNull();
  });
});
