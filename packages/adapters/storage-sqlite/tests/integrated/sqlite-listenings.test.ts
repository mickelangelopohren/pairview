import { fail, succeed, type Listening } from '@pairview/core';
import { describe, expect, it } from 'vitest';
import type { SqliteStorage } from '../../src/index.js';
import { aListening, aReview, aSentReview, TARGET } from '../support/fixtures/storage-fixtures.js';
import { openStorage } from '../support/helpers/temp-database.js';

const STOPPED_AT = new Date('2026-01-01T11:00:00.000Z');
const CLAUDE_PID = 4242;

async function storageWithReview(): Promise<SqliteStorage> {
  const storage = openStorage();
  await storage.reviews.findOrCreate(TARGET, aSentReview);

  return storage;
}

async function storageWithSecondReview(): Promise<SqliteStorage> {
  const storage = await storageWithReview();
  const otherTarget = { ...TARGET, headRef: 'feature/pay' };
  await storage.reviews.findOrCreate(otherTarget, () =>
    aReview({ id: 'review-2', ...otherTarget }),
  );

  return storage;
}

describe('findByReview', () => {
  it('finds nothing before the review was listened to', async () => {
    const { listenings } = await storageWithReview();

    expect(await listenings.findByReview('review-1')).toBeNull();
  });

  it('returns the listening exactly as it was saved', async () => {
    const { listenings } = await storageWithReview();
    const listening = aListening({ claudePid: CLAUDE_PID, stoppedAt: STOPPED_AT });

    await listenings.save(listening);

    expect(await listenings.findByReview('review-1')).toStrictEqual(listening);
  });
});

describe('save', () => {
  it('replaces the listening of the review', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());

    await listenings.save(aListening({ sessionId: 'session-2' }));

    expect(await listenings.findByReview('review-1')).toMatchObject({ sessionId: 'session-2' });
  });

  it('refuses a review that does not exist', async () => {
    const { listenings } = openStorage();

    await expect(listenings.save(aListening())).rejects.toThrow('FOREIGN KEY');
  });

  it('refuses a session that already listens to another review', async () => {
    const { listenings } = await storageWithSecondReview();
    await listenings.save(aListening());

    await expect(listenings.save(aListening({ reviewId: 'review-2' }))).rejects.toThrow('UNIQUE');
  });

  it('lets a session listen to another review once it stopped the first', async () => {
    const { listenings } = await storageWithSecondReview();
    await listenings.save(aListening({ stoppedAt: STOPPED_AT }));

    await listenings.save(aListening({ reviewId: 'review-2' }));

    expect(await listenings.findActive({ sessionId: 'session-1', claudePid: null })).toMatchObject({
      reviewId: 'review-2',
    });
  });
});

describe('findActive', () => {
  it('finds the session by its id', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());

    const found = await listenings.findActive({ sessionId: 'session-1', claudePid: null });

    expect(found?.reviewId).toBe('review-1');
  });

  it('finds the session by its Claude pid after /clear changed its id', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening({ claudePid: CLAUDE_PID }));

    const found = await listenings.findActive({ sessionId: 'new-id', claudePid: CLAUDE_PID });

    expect(found?.reviewId).toBe('review-1');
  });

  it('does not match two sessions that both have no pid', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());

    expect(await listenings.findActive({ sessionId: 'session-2', claudePid: null })).toBeNull();
  });

  it('prefers the session id over a pid that another session reused', async () => {
    const { listenings } = await storageWithSecondReview();
    await listenings.save(aListening({ claudePid: CLAUDE_PID }));
    await listenings.save(aListening({ reviewId: 'review-2', sessionId: 'session-2' }));

    const found = await listenings.findActive({ sessionId: 'session-2', claudePid: CLAUDE_PID });

    expect(found?.reviewId).toBe('review-2');
  });

  it('finds nothing once the listening stopped', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening({ stoppedAt: STOPPED_AT }));

    expect(await listenings.findActive({ sessionId: 'session-1', claudePid: null })).toBeNull();
  });
});

describe('update', () => {
  it('saves the change', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());
    const deliver = (listening: Listening) =>
      succeed({ ...listening, deliveredRoundIds: ['round-1'] });

    await listenings.update('review-1', deliver);

    expect(await listenings.findByReview('review-1')).toMatchObject({
      deliveredRoundIds: ['round-1'],
    });
  });

  it('saves a stop, so the session no longer listens', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());

    await listenings.update('review-1', (listening) =>
      succeed({ ...listening, stoppedAt: STOPPED_AT }),
    );

    expect(await listenings.findByReview('review-1')).toMatchObject({ stoppedAt: STOPPED_AT });
    expect(await listenings.findActive({ sessionId: 'session-1', claudePid: null })).toBeNull();
  });

  it('keeps the listening when the change fails', async () => {
    const { listenings } = await storageWithReview();
    await listenings.save(aListening());

    const result = await listenings.update('review-1', () => fail('already-delivered'));

    expect(result).toEqual({ ok: false, error: 'already-delivered' });
    expect(await listenings.findByReview('review-1')).toStrictEqual(aListening());
  });

  it('says when the review was never listened to', async () => {
    const { listenings } = await storageWithReview();

    const result = await listenings.update('review-1', succeed);

    expect(result).toEqual({ ok: false, error: 'not-listening' });
  });
});
