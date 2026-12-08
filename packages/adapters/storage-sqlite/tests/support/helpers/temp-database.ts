import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import { SqliteStorage, type SqliteStorageOptions } from '../../../src/index.js';

export function createDatabasePath(): string {
  const folder = mkdtempSync(join(tmpdir(), 'pairview-'));

  onTestFinished(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  return join(folder, 'config', 'pairview.db');
}

export function openStorage(
  filePath = createDatabasePath(),
  options: SqliteStorageOptions = {},
): SqliteStorage {
  const storage = new SqliteStorage(filePath, options);

  onTestFinished(() => {
    closeIfOpen(storage);
  });

  return storage;
}

function closeIfOpen(storage: SqliteStorage): void {
  try {
    storage.close();
  } catch {
    // The test already closed it.
  }
}
