import { writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, onTestFinished } from 'vitest';
import { openDatabase } from '../../src/open-database.js';
import { createDatabasePath } from '../support/helpers/temp-database.js';

const LOCK_TIMEOUT_MS = 200;

// A database made before WAL was turned on, which another connection keeps locked.
function lockOldDatabase(path: string): void {
  openDatabase(path, LOCK_TIMEOUT_MS).close();
  const other = new DatabaseSync(path);
  other.exec('PRAGMA journal_mode = DELETE');
  other.exec('BEGIN EXCLUSIVE');

  onTestFinished(() => {
    other.exec('ROLLBACK');
    other.close();
  });
}

// Another process in the middle of a write, holding the write lock.
function holdWriteLock(path: string): void {
  const other = new DatabaseSync(path);
  other.exec('BEGIN IMMEDIATE');

  onTestFinished(() => {
    other.exec('ROLLBACK');
    other.close();
  });
}

function measureMs(work: () => void): number {
  const start = performance.now();

  try {
    work();
  } catch {
    // Only the time is measured here.
  }

  return performance.now() - start;
}

describe('openDatabase', () => {
  it('opens in WAL mode', () => {
    const database = openDatabase(createDatabasePath(), LOCK_TIMEOUT_MS);
    const row = database.prepare('PRAGMA journal_mode').get();
    database.close();

    expect(row).toEqual({ journal_mode: 'wal' });
  });

  it('opens an up-to-date database while another process holds the write lock', () => {
    const path = createDatabasePath();
    openDatabase(path, LOCK_TIMEOUT_MS).close();
    holdWriteLock(path);

    const database = openDatabase(path, LOCK_TIMEOUT_MS);
    database.close();

    expect(database.isOpen).toBe(false);
  });

  it('gives up when the database stays locked longer than the lock timeout', () => {
    const path = createDatabasePath();
    lockOldDatabase(path);

    expect(() => openDatabase(path, LOCK_TIMEOUT_MS)).toThrow('database is locked');
  });

  it('does not try again when the file is not a database', () => {
    const path = createDatabasePath();
    openDatabase(path, LOCK_TIMEOUT_MS).close();
    writeFileSync(path, 'not a database'.repeat(100));

    const elapsedMs = measureMs(() => openDatabase(path, LOCK_TIMEOUT_MS));

    expect(() => openDatabase(path, LOCK_TIMEOUT_MS)).toThrow('not a database');
    expect(elapsedMs).toBeLessThan(LOCK_TIMEOUT_MS);
  });
});
