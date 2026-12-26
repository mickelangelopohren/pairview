import {
  createAddComment,
  createExportForAgent,
  createOpenReview,
  createSendReview,
  succeed,
  type GitPort,
} from '@pairview/core';
import { randomUUID } from 'node:crypto';
import { statSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { aSentReview, aSnapshot, TARGET } from '../support/fixtures/storage-fixtures.js';
import { createDatabasePath, openStorage } from '../support/helpers/temp-database.js';

const PERMISSION_BITS = 0o777;
// Windows has no Unix permission bits. There the database is in the user's AppData folder, which
// only that user can read.
const HAS_PERMISSION_BITS = process.platform !== 'win32';

function getPermissions(path: string): number {
  return statSync(path).mode & PERMISSION_BITS;
}

describe('SqliteStorage', () => {
  it('keeps reviews and snapshots after closing and reopening', async () => {
    const path = createDatabasePath();
    const before = openStorage(path);
    await before.reviews.findOrCreate(TARGET, aSentReview);
    await before.snapshots.save(aSnapshot());
    before.close();

    const after = openStorage(path);

    expect(await after.reviews.findById('review-1')).toStrictEqual(aSentReview());
    expect(await after.snapshots.findById('snapshot-1')).toStrictEqual(aSnapshot());
  });

  it.runIf(HAS_PERMISSION_BITS)('lets only the current user read the database', () => {
    const path = createDatabasePath();
    openStorage(path);

    expect(getPermissions(dirname(path))).toBe(0o700);
    expect(getPermissions(path)).toBe(0o600);
  });

  it.runIf(HAS_PERMISSION_BITS)(
    'lets only the current user read the files SQLite keeps next to the database',
    async () => {
      const path = createDatabasePath();
      const { reviews } = openStorage(path);

      await reviews.findOrCreate(TARGET, aSentReview);

      expect(getPermissions(`${path}-wal`)).toBe(0o600);
      expect(getPermissions(`${path}-shm`)).toBe(0o600);
    },
  );

  it('refuses a database from a newer version of Pairview', () => {
    const path = createDatabasePath();
    openStorage(path).close();
    const database = new DatabaseSync(path);
    database.exec('PRAGMA user_version = 999');
    database.close();

    expect(() => openStorage(path)).toThrow('newer version');
  });

  it('supports the whole pairing loop', async () => {
    const path = createDatabasePath();
    const storage = openStorage(path);
    const changedFiles = { baseCommit: 'base', files: aSnapshot().files };
    const git: GitPort = {
      findProjects: vi.fn(),
      listRefs: vi.fn(),
      readFilesAtCommit: vi.fn(),
      readBytes: vi.fn(),
      findEncoding: vi.fn(),
      readChangedFiles: () => Promise.resolve(succeed(changedFiles)),
    };
    const { reviews, snapshots } = storage;
    const clock = { now: () => new Date() };
    const ids = { generate: () => randomUUID() };
    const dependencies = { git, reviews, snapshots, clock, ids };

    const opened = await createOpenReview(dependencies)(TARGET);

    if (!opened.ok) throw new Error(opened.error);

    const { review, snapshot } = opened.value;
    const round = { reviewId: review.id, roundId: review.openRound.id };
    const line = { path: 'a.ts', side: 'new', line: 1, codeLines: ['one'] } as const;
    await createAddComment(dependencies)({ ...round, ...line, body: 'Please fix' });
    const sent = await createSendReview(dependencies)({ ...round, snapshotId: snapshot.id });
    storage.close();

    const reopened = openStorage(path);
    const exported = await createExportForAgent({ reviews: reopened.reviews })(round);

    expect(sent.ok).toBe(true);
    expect(exported).toHaveProperty('value', expect.stringContaining('Please fix'));
    expect(await reopened.snapshots.findById(snapshot.id)).toStrictEqual(snapshot);
  });
});
