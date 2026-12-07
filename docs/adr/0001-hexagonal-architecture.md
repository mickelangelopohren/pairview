# ADR-001: Hexagonal architecture in a pnpm monorepo

- Status: Accepted
- Date: 2026-12-07

## Context

Pairview will run in three places: a local CLI with a web UI, a Claude Code plugin (MCP server) and a VS Code extension. All three need the same review logic: rounds, comments, viewed state and diffs. The logic also depends on two things that are slow or awkward to test: the `git` binary and a database.

We want one implementation of the review rules, fast tests, and the freedom to swap git or storage without touching those rules.

## Decision

Use ports and adapters (hexagonal architecture), in a pnpm workspace:

- `packages/core` holds the domain model, the use cases and the port interfaces. It has no I/O and no dependencies.
- `packages/adapters/*` implement the ports: `git-cli` for `GitPort`, `storage-sqlite` for `ReviewRepository`.
- `packages/apps/*` are thin shells that wire adapters into the use cases.
- `packages/ui/web` is the React app. It depends on a `ReviewClient` interface, implemented over HTTP (CLI) or `postMessage` (VS Code).

Dependencies point inward only. dependency-cruiser enforces the rules in CI.

We use hexagonal rather than full Clean Architecture: the domain/application split inside core is kept, but not the extra presenter and boundary layers, which would add files without value at this size.

## Consequences

- One set of review rules, reused by every shell.
- Core tests use in-memory fakes and run in milliseconds.
- Swapping SQLite or the git adapter does not touch core.
- More packages and wiring than a single app would need. Accepted: the boundaries are the point of the project.
- Packages that do not exist yet (MCP, VS Code) cost nothing until their version starts.
