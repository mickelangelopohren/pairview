import type { DatabaseSync } from 'node:sqlite';

const SQLITE_BUSY = 5;
// Extended result codes keep the primary code in their low byte.
const PRIMARY_CODE = 0xff;
const RETRY_DELAY_MS = 10;

export type SqlRunner = Pick<DatabaseSync, 'exec'>;

// The CLI and the MCP server use the same file. In this mode a process reading never waits for one
// writing, nor the other way round. SQLite keeps the database's permissions for the files it adds.
// Switching needs the file to itself for a moment, and SQLite does not wait for that as it does for
// other locks. A process that loses the race waits and tries again, then finds WAL already on.
export function useWriteAheadLog(database: SqlRunner, lockTimeoutMs: number): void {
  // Not Date.now(): the system can move the wall clock while we wait, as WSL does to sync it.
  const deadline = performance.now() + lockTimeoutMs;

  for (;;) {
    try {
      database.exec('PRAGMA journal_mode = WAL');

      return;
    } catch (error) {
      const canRetry = isBusy(error) && performance.now() < deadline;

      if (!canRetry) throw error;

      sleep(RETRY_DELAY_MS);
    }
  }
}

function isBusy(error: unknown): boolean {
  if (!(error instanceof Error) || !('errcode' in error)) return false;

  return typeof error.errcode === 'number' && (error.errcode & PRIMARY_CODE) === SQLITE_BUSY;
}

// node:sqlite is synchronous, so opening the database blocks anyway.
function sleep(milliseconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}
