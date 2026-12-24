# ADR-002: Node's built-in SQLite

- Status: Accepted
- Date: 2026-12-08

## Context

Reviews, comments and snapshots are stored in a SQLite file. The spec first picked `better-sqlite3`, which needs native code downloaded or compiled for each system. Node includes SQLite as `node:sqlite`.

## Decision

Use `node:sqlite` in `packages/adapters/storage-sqlite`.

Use WAL mode (changed on 2026-12-09, see below). With the default journal, a process reading waits while another writes. The MCP server reads the database while the web app writes to it, so this now matters.

Switching to WAL needs the file to itself for a moment, and SQLite does not wait for that as it does for other locks. When the switch reports that the database is busy, `openDatabase` waits 10 ms and tries again, until the lock timeout. The process that switched first leaves the file in WAL, so the retry finds it already on.

### Change on 2026-12-09

This ADR first kept the default journal, because several processes creating the database at once could fail with "database is locked" while switching to WAL. Measured with 8 processes opening one database at the same moment, 100 times:

| Database opened         | Before the retry  | With the retry  |
| ----------------------- | ----------------- | --------------- |
| New                     | 101 of 800 failed | 0 of 800 failed |
| Old, in default journal | 111 of 800 failed | 0 of 800 failed |
| Already in WAL          | none failed       | none failed     |

A load test in `storage-sqlite/tests/load` repeats this. Set `PAIRVIEW_LOAD_ROUNDS` to run more rounds.

## Consequences

- Installing Pairview needs no native code.
- SQLite keeps `-wal` and `-shm` files next to the database while it is open, with the database's permissions.
- WAL does not work on network drives. The database lives in the local config folder.
- `node:sqlite` is a release candidate, so its API may still change slightly.
- The oldest Node that Pairview supports is 24.15 (changed on 2026-12-24, before that 26). Older 24 releases work, but print a warning that SQLite is experimental on stderr, where the Stop hook gives reviews to Claude.
- The VS Code extension depends on the Node version bundled with VS Code. If that lacks `node:sqlite`, it needs another adapter; core does not change.
