# @pairview/storage-sqlite

Saves reviews and snapshots in one SQLite file, using Node's built-in `node:sqlite`. Implements core's `ReviewRepository` and `SnapshotStore`.

## Responsibility

- Create the database and upgrade it to the current schema.
- Save each change in a transaction, so simultaneous actions cannot overwrite each other, even from separate processes.
- Store identical file contents only once, however many snapshots include them.

The file holds source code, so only the current user can read it. The app chooses where it lives, always outside the reviewed project.

## Changing the schema

Add a step to the end of the list in `src/migrations.ts`. Never edit a step that has been released.

## May depend on

`@pairview/core` and Node built-ins.
