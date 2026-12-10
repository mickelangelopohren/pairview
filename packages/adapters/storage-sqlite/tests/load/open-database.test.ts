import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { openDatabase } from '../../src/open-database.js';
import { createDatabasePath } from '../support/helpers/temp-database.js';
import { openInProcesses } from '../support/helpers/open-in-processes.js';

const PROCESSES = 8;
// Set PAIRVIEW_LOAD_ROUNDS to run many more rounds by hand.
const ROUNDS = Number(process.env.PAIRVIEW_LOAD_ROUNDS ?? '5');
const TIMEOUT_MS = 30_000 + ROUNDS * 5_000;
const LOCK_TIMEOUT_MS = 5000;

type PrepareDatabase = (path: string) => void;

async function openAtOnceInEveryRound(prepare: PrepareDatabase): Promise<readonly string[]> {
  const outputs: string[] = [];

  for (let round = 0; round < ROUNDS; round += 1) {
    const path = createDatabasePath();
    prepare(path);
    outputs.push(...(await openInProcesses(path, PROCESSES)));
  }

  return outputs;
}

function readJournalMode(path: string): unknown {
  const database = new DatabaseSync(path);
  const row = database.prepare('PRAGMA journal_mode').get();
  database.close();

  return row?.journal_mode;
}

function leaveMissing(): void {
  // The processes create the database.
}

// A database made before WAL was turned on.
function createWithOldJournal(path: string): void {
  openDatabase(path, LOCK_TIMEOUT_MS).close();
  const database = new DatabaseSync(path);
  database.exec('PRAGMA journal_mode = DELETE');
  database.close();
}

describe('openDatabase from many processes at once', () => {
  it(
    'creates the database without any process failing',
    async () => {
      const outputs = await openAtOnceInEveryRound(leaveMissing);

      expect(outputs).toEqual(Array(PROCESSES * ROUNDS).fill('opened'));
    },
    TIMEOUT_MS,
  );

  it(
    'moves an older database to WAL without any process failing',
    async () => {
      const outputs = await openAtOnceInEveryRound(createWithOldJournal);

      expect(outputs).toEqual(Array(PROCESSES * ROUNDS).fill('opened'));
    },
    TIMEOUT_MS,
  );

  it('leaves the database in WAL mode', async () => {
    const path = createDatabasePath();

    await openInProcesses(path, PROCESSES);

    expect(readJournalMode(path)).toBe('wal');
  });
});
