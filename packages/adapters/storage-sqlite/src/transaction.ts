import type { DatabaseSync } from 'node:sqlite';

// IMMEDIATE locks the database before reading, so no other process can change what was read.
export function runInTransaction<Value>(database: DatabaseSync, work: () => Value): Value {
  database.exec('BEGIN IMMEDIATE');

  try {
    const value = work();
    database.exec('COMMIT');

    return value;
  } catch (error) {
    if (database.isTransaction) database.exec('ROLLBACK');

    throw error;
  }
}
