import type { ReviewRepository, SnapshotStore } from '@pairview/core';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from './open-database.js';
import { SqliteReviews } from './sqlite-reviews.js';
import { SqliteSnapshots } from './sqlite-snapshots.js';

const DEFAULT_LOCK_TIMEOUT_MS = 5000;

export interface SqliteStorageOptions {
  readonly lockTimeoutMs?: number;
}

export class SqliteStorage {
  readonly reviews: ReviewRepository;
  readonly snapshots: SnapshotStore;
  private readonly database: DatabaseSync;

  constructor(filePath: string, options: SqliteStorageOptions = {}) {
    const { lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS } = options;

    this.database = openDatabase(filePath, lockTimeoutMs);
    this.reviews = new SqliteReviews(this.database);
    this.snapshots = new SqliteSnapshots(this.database);
  }

  close(): void {
    this.database.close();
  }
}
