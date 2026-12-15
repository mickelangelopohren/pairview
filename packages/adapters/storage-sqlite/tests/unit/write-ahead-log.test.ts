import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWriteAheadLog, type SqlRunner } from '../../src/write-ahead-log.js';

const LOCK_TIMEOUT_MS = 300;
const SQLITE_BUSY = 5;
const SQLITE_BUSY_SNAPSHOT = 517;
const SQLITE_NOTADB = 26;

interface FakeDatabase extends SqlRunner {
  readonly calls: number;
}

function createSqliteError(errcode: number): Error {
  return Object.assign(new Error(`sqlite error ${String(errcode)}`), { errcode });
}

// Fails the switch with the given error a number of times, then lets it through.
function createFakeDatabase(errcode: number, failures: number): FakeDatabase {
  let calls = 0;

  return {
    get calls() {
      return calls;
    },
    exec(): void {
      calls += 1;

      if (calls <= failures) throw createSqliteError(errcode);
    },
  };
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

// Each reading of the wall clock is an hour later than the one before.
function makeWallClockJump(): void {
  const HOUR_MS = 3_600_000;
  let now = Date.now();

  vi.spyOn(Date, 'now').mockImplementation(() => {
    now += HOUR_MS;

    return now;
  });
}

describe('useWriteAheadLog', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('switches at once when nothing is in the way', () => {
    const database = createFakeDatabase(SQLITE_BUSY, 0);

    useWriteAheadLog(database, LOCK_TIMEOUT_MS);

    expect(database.calls).toBe(1);
  });

  it('tries again while another process is switching, until it can', () => {
    const database = createFakeDatabase(SQLITE_BUSY, 3);

    useWriteAheadLog(database, LOCK_TIMEOUT_MS);

    expect(database.calls).toBe(4);
  });

  it('tries again on extended busy codes too', () => {
    const database = createFakeDatabase(SQLITE_BUSY_SNAPSHOT, 2);

    useWriteAheadLog(database, LOCK_TIMEOUT_MS);

    expect(database.calls).toBe(3);
  });

  it('gives up with the busy error once the lock timeout has passed', () => {
    const database = createFakeDatabase(SQLITE_BUSY, Infinity);

    expect(() => {
      useWriteAheadLog(database, LOCK_TIMEOUT_MS);
    }).toThrow('sqlite error 5');
  });

  it('keeps trying for the whole lock timeout, and not much longer', () => {
    const database = createFakeDatabase(SQLITE_BUSY, Infinity);

    const elapsedMs = measureMs(() => {
      useWriteAheadLog(database, LOCK_TIMEOUT_MS);
    });

    expect(elapsedMs).toBeGreaterThanOrEqual(LOCK_TIMEOUT_MS);
    expect(elapsedMs).toBeLessThan(LOCK_TIMEOUT_MS * 2);
  });

  it('keeps trying when the wall clock jumps ahead', () => {
    const database = createFakeDatabase(SQLITE_BUSY, 3);
    makeWallClockJump();

    useWriteAheadLog(database, LOCK_TIMEOUT_MS);

    expect(database.calls).toBe(4);
  });

  it('does not try again after other errors', () => {
    const database = createFakeDatabase(SQLITE_NOTADB, Infinity);

    expect(() => {
      useWriteAheadLog(database, LOCK_TIMEOUT_MS);
    }).toThrow('sqlite error 26');
    expect(database.calls).toBe(1);
  });
});
