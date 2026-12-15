import { describe, expect, it } from 'vitest';
import { approveReview, endReview, sendReview } from '../../../src/domain/review.js';
import {
  aReview,
  aReviewWithComment,
  ended,
  ENDED_AT,
  expectSuccess,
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

  it('starts active', () => {
    expect(aReview()).toMatchObject({ status: 'active', endedAt: null, approval: null });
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

  it('rejects sending a review that has ended', () => {
    const result = sendReview(ended(aReview()), {
      roundId: 'round-1',
      snapshotId: 'snapshot-1',
      nextRoundId: 'round-2',
      sentAt: SENT_AT,
    });

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });
});

describe('endReview', () => {
  it('ends the review and records when', () => {
    const review = expectSuccess(
      endReview(aReview(), { endedAt: ENDED_AT, allowUnsentComments: false }),
    );

    expect(review).toMatchObject({ status: 'ended', endedAt: ENDED_AT, approval: null });
  });

  it('asks for confirmation when the open round has unsent comments', () => {
    const result = endReview(aReviewWithComment(), {
      endedAt: ENDED_AT,
      allowUnsentComments: false,
    });

    expect(result).toEqual({ ok: false, error: 'unsent-comments' });
  });

  it('keeps the unsent comments once the user confirms', () => {
    const review = aReviewWithComment();

    const endedReview = expectSuccess(
      endReview(review, { endedAt: ENDED_AT, allowUnsentComments: true }),
    );

    expect(endedReview.status).toBe('ended');
    expect(endedReview.openRound).toEqual(review.openRound);
  });

  it('needs no confirmation when only sent rounds have comments', () => {
    const result = endReview(sent(aReviewWithComment()), {
      endedAt: ENDED_AT,
      allowUnsentComments: false,
    });

    expect(result.ok).toBe(true);
  });

  it('rejects a review that has already ended', () => {
    const result = endReview(ended(aReview()), { endedAt: ENDED_AT, allowUnsentComments: true });

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });
});

describe('approveReview', () => {
  const approval = { message: 'Open the PR', endedAt: ENDED_AT, allowUnsentComments: false };

  it('ends the review and keeps what the user wrote', () => {
    const review = expectSuccess(approveReview(aReview(), approval));

    expect(review).toMatchObject({
      status: 'ended',
      endedAt: ENDED_AT,
      approval: { message: 'Open the PR' },
    });
  });

  it('drops the blank space around the message', () => {
    const review = expectSuccess(
      approveReview(aReview(), { ...approval, message: ' Open the PR\n' }),
    );

    expect(review.approval).toEqual({ message: 'Open the PR' });
  });

  it('needs no message', () => {
    const review = expectSuccess(approveReview(aReview(), { ...approval, message: ' ' }));

    expect(review.approval).toEqual({ message: '' });
  });

  it('asks for confirmation when the open round has unsent comments', () => {
    const result = approveReview(aReviewWithComment(), approval);

    expect(result).toEqual({ ok: false, error: 'unsent-comments' });
  });

  it('keeps the unsent comments once the user confirms', () => {
    const review = aReviewWithComment();

    const approvedReview = expectSuccess(
      approveReview(review, { ...approval, allowUnsentComments: true }),
    );

    expect(approvedReview.openRound).toEqual(review.openRound);
  });

  it('rejects a review that has already ended', () => {
    const result = approveReview(ended(aReview()), approval);

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });
});
