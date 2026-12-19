import type { ListeningRepository, ReviewRepository, SnapshotStore } from '@pairview/core';
import type { DatabaseSync } from 'node:sqlite';
import { openDatabase } from './open-database.js';
import { SqliteListenings } from './sqlite-listenings.js';
import { SqliteReviews } from './sqlite-reviews.js';
import { SqliteSnapshots } from './sqlite-snapshots.js';

const DEFAULT_LOCK_TIMEOUT_MS = 2000; // SPIKE

export interface SqliteStorageOptions {
  readonly lockTimeoutMs?: number;
}

export class SqliteStorage {
  readonly reviews: ReviewRepository;
  readonly snapshots: SnapshotStore;
  readonly listenings: ListeningRepository;
  private readonly database: DatabaseSync;

  constructor(filePath: string, options: SqliteStorageOptions = {}) {
    const { lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS } = options;

    this.database = openDatabase(filePath, lockTimeoutMs);
    this.reviews = new SqliteReviews(this.database);
    this.snapshots = new SqliteSnapshots(this.database);
    this.listenings = new SqliteListenings(this.database);
  }

  close(): void {
    this.database.close();
  }
}
