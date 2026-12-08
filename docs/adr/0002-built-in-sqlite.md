# ADR-002: Node's built-in SQLite

- Status: Accepted
- Date: 2026-12-08

## Context

Reviews, comments and snapshots are stored in a SQLite file. The spec first picked `better-sqlite3`, which needs native code downloaded or compiled for each system. Node 26, our minimum version, includes SQLite as `node:sqlite`.

## Decision

Use `node:sqlite` in `packages/adapters/storage-sqlite`.

Keep SQLite's default journal instead of WAL mode. Several processes creating the database at once could fail with "database is locked" while switching to WAL, and Pairview's small writes do not need the speed.

## Consequences

- Installing Pairview needs no native code.
- `node:sqlite` is a release candidate in Node 26, so its API may still change slightly.
- The VS Code extension depends on the Node version bundled with VS Code. If that lacks `node:sqlite`, it needs another adapter; core does not change.
