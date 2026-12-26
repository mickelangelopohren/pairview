import type { FileVersion, Snapshot, SnapshotFile, SnapshotStore } from '@pairview/core';
import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { runAsync } from './run-async.js';
import { runInTransaction } from './transaction.js';

const FIND_SNAPSHOT = 'SELECT review_id, base_commit, taken_at FROM snapshots WHERE id = ?';
const FIND_FILES = `
  SELECT path, version_hash, text
  FROM snapshot_files
  LEFT JOIN contents ON contents.hash = snapshot_files.content_hash
  WHERE snapshot_id = ?
  ORDER BY snapshot_files.rowid
`;
const INSERT_SNAPSHOT =
  'INSERT INTO snapshots (id, review_id, base_commit, taken_at) VALUES (?, ?, ?, ?)';
// The same bytes can give another text after an update of Pairview that reads them better.
const INSERT_CONTENT = `
  INSERT INTO contents (hash, text) VALUES (?, ?)
  ON CONFLICT DO UPDATE SET text = excluded.text WHERE text <> excluded.text
`;
const INSERT_FILE =
  'INSERT INTO snapshot_files (snapshot_id, path, version_hash, content_hash) VALUES (?, ?, ?, ?)';
const DELETE_SNAPSHOTS = `
  DELETE FROM snapshots
  WHERE review_id = ? AND id NOT IN (SELECT value FROM json_each(?))
`;
const DELETE_UNUSED_CONTENTS = `
  DELETE FROM contents
  WHERE NOT EXISTS (SELECT 1 FROM snapshot_files WHERE content_hash = contents.hash)
`;

type Row = Record<string, SQLOutputValue>;

export class SqliteSnapshots implements SnapshotStore {
  constructor(private readonly database: DatabaseSync) {}

  save(snapshot: Snapshot): Promise<void> {
    return this.runAtomically(() => {
      this.insertSnapshot(snapshot);

      for (const file of snapshot.files) this.insertFile(snapshot.id, file);
    });
  }

  findById(snapshotId: string): Promise<Snapshot | null> {
    return this.runAtomically(() => {
      const snapshotRow = this.database.prepare(FIND_SNAPSHOT).get(snapshotId);

      if (snapshotRow === undefined) return null;

      const fileRows = this.database.prepare(FIND_FILES).all(snapshotId);

      return createSnapshot(snapshotId, snapshotRow, fileRows);
    });
  }

  deleteAllExcept(reviewId: string, snapshotIdsToKeep: readonly string[]): Promise<void> {
    return this.runAtomically(() => {
      const idsToKeep = JSON.stringify(snapshotIdsToKeep);

      this.database.prepare(DELETE_SNAPSHOTS).run(reviewId, idsToKeep);
      this.database.exec(DELETE_UNUSED_CONTENTS);
    });
  }

  private runAtomically<Value>(work: () => Value): Promise<Value> {
    return runAsync(() => runInTransaction(this.database, work));
  }

  private insertSnapshot({ id, reviewId, baseCommit, takenAt }: Snapshot): void {
    const takenAtText = takenAt.toISOString();

    this.database.prepare(INSERT_SNAPSHOT).run(id, reviewId, baseCommit, takenAtText);
  }

  private insertFile(snapshotId: string, { path, version }: SnapshotFile): void {
    const versionHash = version?.contentHash ?? null;
    const contentHash = this.insertContent(version);

    this.database.prepare(INSERT_FILE).run(snapshotId, path, versionHash, contentHash);
  }

  private insertContent(version: FileVersion | null): string | null {
    if (typeof version?.text !== 'string') return null;

    const bytes = Buffer.from(version.text);
    this.database.prepare(INSERT_CONTENT).run(version.contentHash, bytes);

    return version.contentHash;
  }
}

function createSnapshot(id: string, snapshotRow: Row, fileRows: readonly Row[]): Snapshot {
  return {
    id,
    reviewId: String(snapshotRow.review_id),
    baseCommit: String(snapshotRow.base_commit),
    takenAt: new Date(String(snapshotRow.taken_at)),
    files: fileRows.map(createFile),
  };
}

function createFile(row: Row): SnapshotFile {
  return { path: String(row.path), version: createVersion(row) };
}

function createVersion(row: Row): FileVersion | null {
  const contentHash = row.version_hash;
  const bytes = row.text;

  if (typeof contentHash !== 'string') return null;

  const text = bytes instanceof Uint8Array ? Buffer.from(bytes).toString() : null;

  return { contentHash, text };
}
