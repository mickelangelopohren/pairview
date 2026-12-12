import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, onTestFinished } from 'vitest';
import { migrate } from '../../src/migrations.js';
import { VERSION_1_SCHEMA } from '../support/fixtures/version-1-schema.js';

const LATEST_VERSION = 3;
const VERSION_1_REVIEW = JSON.stringify({ id: 'review-1', createdAt: '2026-01-01T10:00:00.000Z' });

function openInMemory(): DatabaseSync {
  const database = new DatabaseSync(':memory:');

  onTestFinished(() => {
    database.close();
  });

  return database;
}

function aVersion1Database(): DatabaseSync {
  const database = openInMemory();
  database.exec(VERSION_1_SCHEMA);
  database
    .prepare('INSERT INTO reviews VALUES (?, ?, ?, ?, ?)')
    .run('review-1', '/projects/shop', 'origin/develop', 'feature/cart', VERSION_1_REVIEW);
  database
    .prepare('INSERT INTO snapshots VALUES (?, ?, ?, ?)')
    .run('snapshot-1', 'review-1', 'base-commit', '2026-01-01T10:00:00.000Z');

  return database;
}

function readValue(database: DatabaseSync, query: string): unknown {
  const row = database.prepare(query).get() ?? {};

  return Object.values(row)[0];
}

describe('migrate', () => {
  it('creates a new database at the latest version', () => {
    const database = openInMemory();

    migrate(database);

    expect(readValue(database, 'PRAGMA user_version')).toBe(LATEST_VERSION);
  });

  it('makes the reviews of a version 1 database active', () => {
    const database = aVersion1Database();

    migrate(database);

    const data = JSON.parse(String(readValue(database, 'SELECT data FROM reviews'))) as unknown;
    expect(data).toEqual({ ...JSON.parse(VERSION_1_REVIEW), status: 'active', endedAt: null });
    expect(readValue(database, 'PRAGMA user_version')).toBe(LATEST_VERSION);
  });

  it('keeps the snapshots of a version 1 database', () => {
    const database = aVersion1Database();

    migrate(database);

    expect(readValue(database, 'SELECT count(*) FROM snapshots')).toBe(1);
  });

  it('leaves foreign keys on', () => {
    const database = aVersion1Database();

    migrate(database);

    expect(readValue(database, 'PRAGMA foreign_keys')).toBe(1);
  });

  it('allows only one active review per target', () => {
    const database = aVersion1Database();
    migrate(database);
    const insert = database.prepare(
      'INSERT INTO reviews (id, repo_path, base_ref, head_ref, data) VALUES (?, ?, ?, ?, ?)',
    );
    const target = ['/projects/shop', 'origin/develop', 'feature/cart'];

    expect(() => insert.run('review-2', ...target, '{"status":"active"}')).toThrow('UNIQUE');
    expect(() => insert.run('review-3', ...target, '{"status":"ended"}')).not.toThrow();
  });

  it('refuses a review without a known status', () => {
    const database = aVersion1Database();
    migrate(database);
    const insert = database.prepare(
      'INSERT INTO reviews (id, repo_path, base_ref, head_ref, data) VALUES (?, ?, ?, ?, ?)',
    );
    const target = ['/projects/blog', 'main', 'feature'];

    expect(() => insert.run('review-2', ...target, '{}')).toThrow('NOT NULL');
    expect(() => insert.run('review-3', ...target, '{"status":"paused"}')).toThrow('CHECK');
  });

  it('adds the listenings, which go when their review is deleted', () => {
    const database = aVersion1Database();
    migrate(database);
    database
      .prepare('INSERT INTO listenings VALUES (?, ?, ?, ?, ?, ?)')
      .run('review-1', 'session-1', null, '2026-01-01T10:30:00.000Z', null, '[]');

    database.exec("DELETE FROM reviews WHERE id = 'review-1'");

    expect(readValue(database, 'SELECT count(*) FROM listenings')).toBe(0);
  });
});
