# @pairview/core

The heart of Pairview: the domain model and the use cases. Every shell (CLI, Claude Code plugin, VS Code extension) calls into this package.

## Responsibility

- `src/domain/` — entities (Review, Round, Comment, FileState), value objects and invariants.
- `src/application/` — use cases such as `openReview`, `addComment` and `sendReview`.
- `src/ports/` — interfaces the outside world implements: `GitPort`, `ReviewRepository`, `SnapshotStore`, `Clock`, `IdGenerator`.

## May depend on

Nothing outside this package: no Node built-ins, no npm packages, no other workspace packages. This rule is checked in CI by dependency-cruiser.

## Testing

Use cases are tested with in-memory fakes of the ports, so tests are fast and need no git or database.
