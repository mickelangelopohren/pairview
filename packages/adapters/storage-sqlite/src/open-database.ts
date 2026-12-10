import { closeSync, mkdirSync, openSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from './migrations.js';

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;

export function openDatabase(filePath: string, lockTimeoutMs: number): DatabaseSync {
  createPrivateFile(filePath);

  const database = new DatabaseSync(filePath, { timeout: lockTimeoutMs });

  try {
    useWriteAheadLog(database);
    migrate(database);
  } catch (error) {
    database.close();

    throw error;
  }

  return database;
}

// The CLI and the MCP server use the same file. In this mode a process reading never waits for one
// writing, nor the other way round. SQLite keeps the database's permissions for the files it adds.
function useWriteAheadLog(database: DatabaseSync): void {
  database.exec('PRAGMA journal_mode = WAL');
}

// SQLite would create a file that other users can read, and the database holds source code.
function createPrivateFile(filePath: string): void {
  const folder = dirname(filePath);
  mkdirSync(folder, { recursive: true, mode: OWNER_ONLY_FOLDER });

  const file = openSync(filePath, 'a', OWNER_ONLY_FILE);
  closeSync(file);
}
