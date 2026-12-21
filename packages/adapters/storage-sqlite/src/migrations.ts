import type { DatabaseSync } from 'node:sqlite';
import { runInTransaction } from './transaction.js';

const CREATE_REVIEWS_AND_SNAPSHOTS = `
  CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    repo_path TEXT NOT NULL,
    base_ref TEXT NOT NULL,
    head_ref TEXT NOT NULL,
    data TEXT NOT NULL CHECK (json_valid(data)),
    UNIQUE (repo_path, base_ref, head_ref)
  ) STRICT;

  CREATE TABLE snapshots (
    id TEXT PRIMARY KEY,
    review_id TEXT NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    base_commit TEXT NOT NULL,
    taken_at TEXT NOT NULL
  ) STRICT;

  CREATE INDEX snapshots_by_review ON snapshots (review_id);

  CREATE TABLE contents (
    hash TEXT PRIMARY KEY,
    text BLOB NOT NULL
  ) STRICT;

  CREATE TABLE snapshot_files (
    snapshot_id TEXT NOT NULL REFERENCES snapshots (id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    version_hash TEXT,
    content_hash TEXT REFERENCES contents (hash),
    PRIMARY KEY (snapshot_id, path),
    CHECK (content_hash IS NULL OR content_hash = version_hash)
  ) STRICT;

  CREATE INDEX snapshot_files_by_content ON snapshot_files (content_hash);
`;

// Reviews can end (ADR-004), and only one active review may exist per target. SQLite cannot drop
// the table's UNIQUE constraint, so the table is rebuilt. Existing reviews become active.
const ADD_REVIEW_STATUS = `
  CREATE TABLE new_reviews (
    id TEXT PRIMARY KEY,
    repo_path TEXT NOT NULL,
    base_ref TEXT NOT NULL,
    head_ref TEXT NOT NULL,
    data TEXT NOT NULL CHECK (json_valid(data)),
    status TEXT NOT NULL GENERATED ALWAYS AS (data ->> '$.status') VIRTUAL
      CHECK (status IN ('active', 'ended'))
  ) STRICT;

  INSERT INTO new_reviews (id, repo_path, base_ref, head_ref, data)
    SELECT id, repo_path, base_ref, head_ref, json_set(data, '$.status', 'active', '$.endedAt', NULL)
    FROM reviews;

  DROP TABLE reviews;
  ALTER TABLE new_reviews RENAME TO reviews;

  CREATE UNIQUE INDEX one_active_review_per_target
    ON reviews (repo_path, base_ref, head_ref) WHERE status = 'active';
`;

// A session listens to one review at a time; a review keeps its row after the listening stops.
const ADD_LISTENINGS = `
  CREATE TABLE listenings (
    review_id TEXT PRIMARY KEY REFERENCES reviews (id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    agent_pid INTEGER,
    started_at TEXT NOT NULL,
    stopped_at TEXT,
    delivered_round_ids TEXT NOT NULL CHECK (json_valid(delivered_round_ids))
  ) STRICT;

  CREATE UNIQUE INDEX one_active_listening_per_session
    ON listenings (session_id) WHERE stopped_at IS NULL;

  CREATE INDEX active_listenings_by_agent_pid
    ON listenings (agent_pid) WHERE stopped_at IS NULL;
`;

const MIGRATIONS = Object.freeze([CREATE_REVIEWS_AND_SNAPSHOTS, ADD_REVIEW_STATUS, ADD_LISTENINGS]);
const PRAGMA_ON = 1;

// Dropping a table would delete the rows that reference it, through ON DELETE CASCADE, so foreign
// keys are off while a table is rebuilt. SQLite switches them only outside a transaction.
export function migrate(database: DatabaseSync): void {
  // Each Pairview process opens the database, so it must not wait for the write lock when there is
  // nothing to migrate: many hooks starting at once would queue past the lock timeout. The
  // transaction reads the version again, in case another process migrates meanwhile.
  if (readVersion(database) === MIGRATIONS.length) return;

  const foreignKeysWereOn = readForeignKeys(database);
  database.exec('PRAGMA foreign_keys = OFF');

  try {
    runInTransaction(database, () => {
      runPendingMigrations(database);
    });
  } finally {
    setForeignKeys(database, foreignKeysWereOn);
  }
}

function runPendingMigrations(database: DatabaseSync): void {
  const currentVersion = readVersion(database);

  if (currentVersion > MIGRATIONS.length) {
    throw new Error('The Pairview database was created by a newer version of Pairview');
  }

  const pendingMigrations = MIGRATIONS.slice(currentVersion);

  for (const migration of pendingMigrations) database.exec(migration);

  checkForeignKeys(database);
  database.exec(`PRAGMA user_version = ${String(MIGRATIONS.length)}`);
}

function checkForeignKeys(database: DatabaseSync): void {
  const brokenReferences = database.prepare('PRAGMA foreign_key_check').all();

  if (brokenReferences.length > 0) {
    throw new Error('A database migration left rows that reference missing rows');
  }
}

function readForeignKeys(database: DatabaseSync): boolean {
  const row = database.prepare('PRAGMA foreign_keys').get();

  return Number(row?.foreign_keys) === PRAGMA_ON;
}

function setForeignKeys(database: DatabaseSync, on: boolean): void {
  const value = on ? 'ON' : 'OFF';

  database.exec(`PRAGMA foreign_keys = ${value}`);
}

function readVersion(database: DatabaseSync): number {
  const row = database.prepare('PRAGMA user_version').get();

  return Number(row?.user_version);
}
