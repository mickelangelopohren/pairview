import { describe, expect, it } from 'vitest';
import { sendReview } from '../../../src/domain/review.js';
import {
  aReview,
  aReviewWithComment,
  SENT_AT,
  sent,
} from '../../support/fixtures/review-fixtures.js';

describe('startReview', () => {
  it('opens round 1 from the base branch, with no comments or viewed files', () => {
    const review = aReview();

    expect(review.openRound).toMatchObject({
      id: 'round-1',
      status: 'open',
      number: 1,
      baseSnapshotId: null,
      comments: [],
    });
    expect(review.sentRounds).toEqual([]);
    expect(review.viewedFiles).toEqual([]);
  });
});

describe('sendReview', () => {
  it('keeps the sent round with its comments and snapshot', () => {
    const review = aReviewWithComment();

    expect(sent(review).sentRounds).toEqual([
      { ...review.openRound, status: 'sent', snapshotId: 'snapshot-1', sentAt: SENT_AT },
    ]);
  });

  it('opens the next round, empty and starting from the snapshot just sent', () => {
    expect(sent(aReviewWithComment()).openRound).toEqual({
      id: 'round-2',
      status: 'open',
      number: 2,
      baseSnapshotId: 'snapshot-1',
      startedAt: SENT_AT,
      comments: [],
    });
  });

  it('registers a new round each time it is sent', () => {
    const review = sent(sent(aReview()), { snapshotId: 'snapshot-2', nextRoundId: 'round-3' });

    expect(review.sentRounds.map((round) => round.number)).toEqual([1, 2]);
    expect(review.openRound).toMatchObject({ number: 3, baseSnapshotId: 'snapshot-2' });
  });

  it('can be sent without comments', () => {
    expect(sent(aReview()).sentRounds).toHaveLength(1);
  });

  it.each([
    ['round-1', 'round-already-sent'],
    ['unknown', 'round-not-found'],
  ])('rejects sending %s when it is not the open round', (roundId, error) => {
    const result = sendReview(sent(aReview()), {
      roundId,
      snapshotId: 'snapshot-2',
      nextRoundId: 'round-3',
      sentAt: SENT_AT,
    });

    expect(result).toEqual({ ok: false, error });
  });

  it('does not modify the original review', () => {
    const review = aReviewWithComment();

    sent(review);

    expect(review).toEqual(aReviewWithComment());
  });
});
