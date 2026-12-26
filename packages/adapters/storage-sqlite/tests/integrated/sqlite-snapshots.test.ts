import type { SnapshotFile } from '@pairview/core';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { SqliteStorage } from '../../src/index.js';
import { aReview, aSnapshot, TARGET } from '../support/fixtures/storage-fixtures.js';
import { createDatabasePath, openStorage } from '../support/helpers/temp-database.js';

async function openWithReviews(path = createDatabasePath()): Promise<SqliteStorage> {
  const storage = openStorage(path);
  const otherReview = aReview({ id: 'review-2', headRef: 'fix/tax' });
  await storage.reviews.findOrCreate(TARGET, aReview);
  await storage.reviews.findOrCreate(otherReview, () => otherReview);

  return storage;
}

function textFile(path: string, contentHash: string, text: string | null): SnapshotFile {
  return { path, version: { contentHash, text } };
}

function listContentHashes(path: string): readonly unknown[] {
  const database = new DatabaseSync(path, { readOnly: true });
  const rows = database.prepare('SELECT hash FROM contents ORDER BY hash').all();
  database.close();

  return rows.map((row) => row.hash);
}

describe('save and findById', () => {
  it('finds nothing when the snapshot does not exist', async () => {
    const { snapshots } = await openWithReviews();

    expect(await snapshots.findById('unknown')).toBeNull();
  });

  it('returns text, empty, binary and deleted files as they were saved', async () => {
    const { snapshots } = await openWithReviews();
    const snapshot = aSnapshot({
      files: [
        textFile('z.ts', 'hash-1', 'ação 🎉\r\n'),
        textFile('empty.ts', 'hash-2', ''),
        textFile('nul.txt', 'hash-3', 'before\0after'),
        textFile('image.png', 'hash-4', null),
        { path: 'deleted.ts', version: null },
      ],
    });

    await snapshots.save(snapshot);

    expect(await snapshots.findById('snapshot-1')).toStrictEqual(snapshot);
  });

  it('replaces a text that is now read in another way', async () => {
    const { snapshots } = await openWithReviews();
    await snapshots.save(aSnapshot({ files: [textFile('a.txt', 'hash-1', 'ol\ufffd')] }));
    const better = aSnapshot({ id: 'snapshot-2', files: [textFile('a.txt', 'hash-1', 'olá')] });

    await snapshots.save(better);

    expect(await snapshots.findById('snapshot-2')).toStrictEqual(better);
  });

  it('saves a snapshot without files', async () => {
    const { snapshots } = await openWithReviews();
    await snapshots.save(aSnapshot({ files: [] }));

    expect(await snapshots.findById('snapshot-1')).toStrictEqual(aSnapshot({ files: [] }));
  });

  it('keeps text hidden in one file and visible in another with the same content', async () => {
    const { snapshots } = await openWithReviews();
    const files = [textFile('hidden', 'hash-1', null), textFile('visible', 'hash-1', 'one')];
    await snapshots.save(aSnapshot({ files }));

    expect((await snapshots.findById('snapshot-1'))?.files).toEqual(files);
  });

  it('stores the same content only once', async () => {
    const path = createDatabasePath();
    const { snapshots } = await openWithReviews(path);
    const files = [textFile('a.ts', 'hash-1', 'one'), textFile('b.ts', 'hash-1', 'one')];
    await snapshots.save(aSnapshot({ files }));
    await snapshots.save(aSnapshot({ id: 'snapshot-2', files }));

    expect(listContentHashes(path)).toEqual(['hash-1']);
  });

  it('saves nothing when one of the files cannot be saved', async () => {
    const path = createDatabasePath();
    const { snapshots } = await openWithReviews(path);
    const files = [textFile('a.ts', 'hash-1', 'one'), textFile('a.ts', 'hash-2', 'two')];

    await expect(snapshots.save(aSnapshot({ files }))).rejects.toThrow('UNIQUE');

    expect(await snapshots.findById('snapshot-1')).toBeNull();
    expect(listContentHashes(path)).toEqual([]);
  });

  it('rejects the snapshot of an unknown review', async () => {
    const { snapshots } = await openWithReviews();

    await expect(snapshots.save(aSnapshot({ reviewId: 'unknown' }))).rejects.toThrow('FOREIGN KEY');
  });
});

describe('deleteAllExcept', () => {
  async function saveSnapshots({ snapshots }: SqliteStorage): Promise<void> {
    await snapshots.save(aSnapshot({ id: 'old', files: [textFile('a.ts', 'hash-old', 'old')] }));
    await snapshots.save(aSnapshot({ id: 'sent', files: [textFile('a.ts', 'hash-sent', 'sent')] }));
    await snapshots.save(
      aSnapshot({
        id: 'other',
        reviewId: 'review-2',
        files: [textFile('a.ts', 'hash-other', 'other')],
      }),
    );
  }

  async function listRemaining({ snapshots }: SqliteStorage): Promise<readonly string[]> {
    const found = await Promise.all(['old', 'sent', 'other'].map((id) => snapshots.findById(id)));

    return found.flatMap((snapshot) => snapshot?.id ?? []);
  }

  it('keeps the listed snapshots and those of other reviews', async () => {
    const storage = await openWithReviews();
    await saveSnapshots(storage);

    await storage.snapshots.deleteAllExcept('review-1', ['sent']);

    expect(await listRemaining(storage)).toEqual(['sent', 'other']);
  });

  it('deletes every snapshot of the review when none is listed', async () => {
    const storage = await openWithReviews();
    await saveSnapshots(storage);

    await storage.snapshots.deleteAllExcept('review-1', []);

    expect(await listRemaining(storage)).toEqual(['other']);
  });

  it('deletes contents that no snapshot uses anymore', async () => {
    const path = createDatabasePath();
    const storage = await openWithReviews(path);
    await saveSnapshots(storage);

    await storage.snapshots.deleteAllExcept('review-1', ['sent']);

    expect(listContentHashes(path)).toEqual(['hash-other', 'hash-sent']);
  });
});
