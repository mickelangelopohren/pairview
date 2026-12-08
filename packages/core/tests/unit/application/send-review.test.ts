import { describe, expect, it } from 'vitest';
import type { LoadedReview, SendReviewRequest } from '../../../src/index.js';
import { expectSuccess, SENT_AT, TARGET } from '../../support/fixtures/review-fixtures.js';
import { FIRST_CHANGES, LATER_CHANGES } from '../../support/fixtures/snapshot-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

function requestFor({ review, snapshot }: LoadedReview): SendReviewRequest {
  return { reviewId: review.id, roundId: review.openRound.id, snapshotId: snapshot.id };
}

async function appWithOpenReview(): Promise<{ app: TestApp; opened: LoadedReview }> {
  const app = new TestApp();
  app.git.willReturn(FIRST_CHANGES);
  return { app, opened: expectSuccess(await app.openReview(TARGET)) };
}

describe('sendReview', () => {
  it('stores the sent round and opens the next one', async () => {
    const { app, opened } = await appWithOpenReview();
    app.clock.setTime(SENT_AT);

    const review = expectSuccess(await app.sendReview(requestFor(opened)));

    expect(review.sentRounds).toMatchObject([
      { number: 1, snapshotId: opened.snapshot.id, sentAt: SENT_AT },
    ]);
    expect(review.openRound).toMatchObject({ number: 2, baseSnapshotId: opened.snapshot.id });
    expect(app.reviews.all).toEqual([review]);
  });

  it('keeps the files as they were on screen, even if they changed before sending', async () => {
    const { app, opened } = await appWithOpenReview();
    app.git.willReturn(LATER_CHANGES);

    await app.sendReview(requestFor(opened));

    expect(app.snapshots.all).toEqual([opened.snapshot]);
    expect(opened.snapshot.files).toEqual(FIRST_CHANGES.files);
  });

  it('deletes snapshots that were loaded but never sent', async () => {
    const { app, opened } = await appWithOpenReview();
    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    await app.sendReview(requestFor(refreshed));

    expect(app.snapshots.all).toEqual([refreshed.snapshot]);
  });

  it('keeps the snapshots of earlier rounds and of other reviews', async () => {
    const { app, opened } = await appWithOpenReview();
    const other = expectSuccess(await app.openReview({ ...TARGET, headRef: 'fix/tax' }));
    await app.sendReview(requestFor(opened));
    const refreshed = expectSuccess(await app.refreshReview(opened.review.id));

    await app.sendReview(requestFor(refreshed));

    expect(app.snapshots.all.map(({ id }) => id).sort()).toEqual(
      [opened.snapshot.id, other.snapshot.id, refreshed.snapshot.id].sort(),
    );
  });

  it('registers only one round when Send is clicked twice', async () => {
    const { app, opened } = await appWithOpenReview();
    const request = requestFor(opened);

    const results = await Promise.all([app.sendReview(request), app.sendReview(request)]);

    expect(results.map((result) => result.ok)).toEqual([true, false]);
    expect(results[1]).toEqual({ ok: false, error: 'round-already-sent' });
    expect(app.reviews.all[0]?.sentRounds).toHaveLength(1);
  });

  it('can send the next round without refreshing', async () => {
    const { app, opened } = await appWithOpenReview();
    const review = expectSuccess(await app.sendReview(requestFor(opened)));

    const resent = expectSuccess(
      await app.sendReview({ ...requestFor(opened), roundId: review.openRound.id }),
    );

    expect(resent.sentRounds).toHaveLength(2);
  });

  it('rejects an unknown snapshot', async () => {
    const { app, opened } = await appWithOpenReview();

    expect(await app.sendReview({ ...requestFor(opened), snapshotId: 'unknown' })).toEqual({
      ok: false,
      error: 'snapshot-not-found',
    });
    expect(app.reviews.all).toEqual([opened.review]);
  });

  it('rejects the snapshot of another review', async () => {
    const { app, opened } = await appWithOpenReview();
    const other = expectSuccess(await app.openReview({ ...TARGET, headRef: 'fix/tax' }));

    expect(await app.sendReview({ ...requestFor(opened), snapshotId: other.snapshot.id })).toEqual({
      ok: false,
      error: 'snapshot-not-found',
    });
  });
});
