# Pairview — Spec v0.1

Status: draft · 2026-12-07

## Overview

Pairview is a local, GitHub-style review tool for AI-assisted code: you review the agent's changes in rounds, leave inline comments, and each new round shows only what changed since the last one, with a toggle back to the full branch diff.

It is a personal open-source project, built to fit one developer's review workflow first. Others are welcome to use it; there is no commercial goal.

**Goals**

- Review a branch diff quickly, with GitHub-like navigation: file tree, per-file diff, viewed state, inline comments.
- Make review rounds first-class: close a round, and the next one shows only the changes since then.
- Keep all review logic in one core, reused by three shells: a local CLI, a Claude Code plugin and a VS Code extension.
- Serve as a portfolio example of hexagonal architecture with enforced boundaries.

**Non-goals**

- Replacing GitHub or GitLab pull requests, or syncing comments to them.
- Running AI reviews itself; the agent is a consumer of the review, not part of Pairview.
- Multi-user collaboration or any hosted/cloud component.

## Scope

v0.1 is the local CLI shell, good enough for daily use. The other shells come after the core is stable.

### v0.1 — local CLI (MVP)

| Feature         | Behaviour                                                                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project picker  | Scan a root folder for git repos; pick one. The root is configurable and remembered.                                                                                                                     |
| Branch compare  | Pick "compare with" (head, default: current branch) and "compare to" (base, default: `origin/<default branch>`). Diff uses the merge base.                                                               |
| File tree       | Folder tree of changed files with status A / M / D / R and a viewed counter ("0 of 118 viewed").                                                                                                         |
| File view       | Per file: Diff or full File, plus a global "All: Diff / All: File" switch. Unified view first; split view later.                                                                                         |
| Viewed          | Checkbox per file. Stored with the file's content hash; un-checks itself when the file changes.                                                                                                          |
| Inline comments | Comment on any line of the diff (added, removed or context). Edit and delete. Count shown per file.                                                                                                      |
| Refresh diff    | Re-read git without losing comments or viewed state.                                                                                                                                                     |
| Send review     | Save the review and close the current round. The next review starts round N+1.                                                                                                                           |
| Rounds          | Round 2+ shows only what changed since the previous round's snapshot (interdiff), with a toggle to switch between "since last round" and "full branch" at any time. The choice is remembered per review. |
| Copy for agent  | Copy the open comments of the current round as structured text with `file:line` and the code line.                                                                                                       |
| Themes          | UI theme (dark / light) and a separate code theme ("match page" or a Shiki theme).                                                                                                                       |

### Later

| Version | Adds                                                                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| v0.2    | MCP server + Claude Code plugin: read open comments, reply, resolve, start a round. Comment status (open / replied / resolved). |
| v0.3    | VS Code extension: webview with the same UI, jump-to-file, optional native Comments API.                                        |
| Backlog | Split diff view, keyboard shortcuts, search in diff, uncommitted changes as a target, export to Markdown.                       |

## Domain model

A Review belongs to one repo and one base/head pair; it holds Rounds, and each Round holds the Comments made during it. File viewed state lives on the Review, keyed by content hash.

| Entity    | Key fields                                                                          | Notes                                                                                                                              |
| --------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Review    | id, repoPath, baseRef, headRef, createdAt                                           | One per (repoPath, baseRef, headRef). Reopening the same pair resumes it.                                                          |
| Round     | id, reviewId, number, status (open / closed), baseSha, headSha, startedAt, closedAt | `headSha` is the snapshot reviewed in this round. Closed by "Send review".                                                         |
| Comment   | id, roundId, path, side (old / new), line, codeLine, body, createdAt, updatedAt     | `codeLine` = the line's text when commented, used to detect outdated comments. Status (open / replied / resolved) arrives in v0.2. |
| FileState | reviewId, path, viewed, viewedBlobHash                                              | Viewed is valid only while the file's blob hash at head equals `viewedBlobHash`.                                                   |

Value objects (no identity): `DiffTarget` (base, head), `FileDiff` (path, oldPath, status, hunks), `Hunk`, `DiffLine` (side, oldLine, newLine, text), `LineRef` (path, side, line).

### Invariants

1. A Review has exactly one open Round at a time.
2. Comments are added, edited or deleted only in the open Round; closed Rounds are read-only.
3. Round 1 diffs `merge-base(base, head)` → `head`. Round N+1 diffs Round N's `headSha` → current `head` (the interdiff). `git diff <sha1> <sha2>` works even after a rebase, so no ancestry is required.
4. Closing a Round stores the current `headSha`; the next Round opens immediately with the new head.
5. A Comment whose `codeLine` no longer matches the line at the current head is shown as outdated, never silently moved or dropped.
6. A file shows as viewed only when its current blob hash equals `viewedBlobHash`.

## Use cases and ports

The core exposes use cases to the shells and depends only on driven ports; every shell calls the same use cases.

### Use cases (`core/application`)

| Use case                                 | Input                         | Output                                    |
| ---------------------------------------- | ----------------------------- | ----------------------------------------- |
| listProjects                             | rootDir                       | repos found under rootDir                 |
| listRefs                                 | repoPath                      | local and remote branches, current branch |
| openReview                               | repoPath, baseRef, headRef    | Review + open Round (created or resumed)  |
| getChangedFiles                          | reviewId, mode (round / full) | FileDiff summaries + viewed state         |
| getFileDiff                              | reviewId, path, mode          | FileDiff with hunks + comments on it      |
| getFileContent                           | reviewId, path                | full file at head + comments on it        |
| setViewed                                | reviewId, path, viewed        | FileState                                 |
| addComment / editComment / deleteComment | roundId, LineRef, body        | Comment                                   |
| closeRound ("Send review")               | reviewId                      | closed Round + new open Round             |
| exportForAgent                           | reviewId, roundId?            | structured text of open comments          |

### Driven ports (`core/ports`)

| Port               | Responsibility                                                             | v0.1 adapter                                 |
| ------------------ | -------------------------------------------------------------------------- | -------------------------------------------- |
| `GitPort`          | find repos, list refs, resolve sha, merge-base, diff, read blob, blob hash | `adapters/git-cli` (`execFile('git', args)`) |
| `ReviewRepository` | persist Reviews, Rounds, Comments, FileStates                              | `adapters/storage-sqlite`                    |
| `Clock`            | current time                                                               | system clock (fake in tests)                 |
| `IdGenerator`      | new ids                                                                    | `crypto.randomUUID`                          |

### Frontend port (`ui/web`)

`ReviewClient` mirrors the use cases one-to-one. The React app depends only on this interface; `client-http` implements it over HTTP for the CLI, `client-vscode` over `postMessage` for the extension.

## Architecture

Pairview uses ports and adapters: all review logic lives in `core`, and each shell is a thin composition root that wires adapters into it.

```mermaid
flowchart TB
  subgraph shells[Shells]
    cli[Local CLI<br/>Fastify + React web]
    plugin[Claude Code plugin<br/>MCP server + commands]
    vscode[VS Code extension<br/>webview + extension host]
  end
  subgraph core[core: pure TypeScript, no I/O]
    domain[domain<br/>Review, Round, Comment, FileState]
    application[application<br/>use cases]
    ports[ports<br/>GitPort, ReviewRepository, Clock, IdGenerator]
  end
  git[git-cli<br/>GitPort via execFile]
  sqlite[storage-sqlite<br/>ReviewRepository]
  cli -- call use cases --> core
  plugin -- call use cases --> core
  vscode -- call use cases --> core
  git -- implements --> ports
  sqlite -- implements --> ports
```

Dependencies point inward only: `apps → adapters → core`, and `core` imports nothing outside itself. A `dependency-cruiser` rule in CI fails the build on any import that breaks this.

### Folder structure

```
packages/
  core/                  # pure TS, no I/O, no framework
    src/domain/          # entities, value objects, invariants
    src/application/     # use cases
    src/ports/           # GitPort, ReviewRepository, Clock, IdGenerator
  shared/                # API types + Zod schemas used by server and web
  adapters/
    git-cli/             # GitPort via execFile('git', [...])
    storage-sqlite/      # ReviewRepository via better-sqlite3
  ui/
    web/                 # React app, depends on the ReviewClient port
    client-http/         # ReviewClient over HTTP
    client-vscode/       # ReviewClient over postMessage (v0.3)
  apps/
    cli/                 # Fastify server + npx launcher (v0.1)
    mcp/                 # MCP server for the Claude Code plugin (v0.2)
    vscode/              # extension host + webview (v0.3)
```

v0.1 builds only `core`, `shared`, both adapters, `web`, `client-http` and `apps/cli`; the other folders are created when their version starts.

## HTTP API (CLI shell)

The CLI serves the React app and a JSON API under `/api` on `127.0.0.1` only. Each route maps to one use case; request and response types live in `packages/shared` and are validated with Zod at the boundary.

| Method | Route                                     | Use case                                    |
| ------ | ----------------------------------------- | ------------------------------------------- |
| GET    | `/api/projects`                           | listProjects                                |
| GET    | `/api/projects/:repoId/refs`              | listRefs                                    |
| POST   | `/api/reviews`                            | openReview (body: repoId, baseRef, headRef) |
| GET    | `/api/reviews/:id/files?mode=round\|full` | getChangedFiles                             |
| GET    | `/api/reviews/:id/files/diff?path=&mode=` | getFileDiff                                 |
| GET    | `/api/reviews/:id/files/content?path=`    | getFileContent                              |
| PUT    | `/api/reviews/:id/files/viewed`           | setViewed (body: path, viewed)              |
| POST   | `/api/rounds/:id/comments`                | addComment                                  |
| PATCH  | `/api/comments/:id`                       | editComment                                 |
| DELETE | `/api/comments/:id`                       | deleteComment                               |
| POST   | `/api/reviews/:id/rounds/close`           | closeRound ("Send review")                  |
| GET    | `/api/reviews/:id/export?format=agent`    | exportForAgent                              |

Errors use one shape, `{ code, message, details? }`, with 400 for validation, 404 for unknown ids or refs, 409 for writes to a closed round, and 500 only for unexpected failures. `repoId` is an opaque id the server issues from the scanned list, so clients never send raw filesystem paths.

## Tech stack and requirements

Everything is TypeScript in a pnpm monorepo; library choices below are the starting picks and can change per ADR.

| Area                | Choice                                                                      |
| ------------------- | --------------------------------------------------------------------------- |
| Language / runtime  | TypeScript (strict), Node.js LTS                                            |
| Monorepo            | pnpm workspaces, project references                                         |
| Backend (CLI shell) | Fastify, Zod for request validation                                         |
| Git                 | `git` binary via `execFile` (args array, no shell)                          |
| Storage             | SQLite via `better-sqlite3`, one DB file in the user config folder          |
| Frontend            | React + Vite                                                                |
| Diff rendering      | `@git-diff-view/react` or `react-diff-view` (spike to decide)               |
| Syntax highlighting | Shiki                                                                       |
| Large lists         | TanStack Virtual                                                            |
| Data / UI state     | TanStack Query / Zustand                                                    |
| Tests               | Vitest; core tested with fake ports; adapters tested against temp git repos |
| Boundaries          | `dependency-cruiser` rule in CI: `core` imports nothing outside itself      |
| CI                  | GitHub Actions: lint, typecheck, test, boundary check                       |

### Security

- Bind to `127.0.0.1` only; never `0.0.0.0` by default.
- Run git with `execFile` and an args array; validate refs with `git check-ref-format` and resolve them to SHAs before use.
- Accept only `repoId`s issued by the server; reject paths outside the scanned root.
- Require a random session token (printed in the URL the CLI opens) on every API call, so other local pages cannot call the API.

### Non-functional

- A 120-file diff loads its file list in under 1 s; file diffs load on demand.
- Comments and viewed state survive refreshes, restarts and rebases.
- No network access at runtime; nothing leaves the machine.

## Engineering principles

Code is written for humans first: clear names, small units and consistent formatting matter as much as working features.

| Area       | Rule                                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean Code | Intention-revealing names, small functions with one job, no magic values, comments explain why, not what.                                             |
| SOLID      | Single responsibility per module; core depends on port interfaces (dependency inversion); adapters are swappable without touching core (open/closed). |
| TypeScript | `strict: true`, no `any`, explicit return types on exported functions, errors as typed results in core.                                               |
| Formatting | Prettier, one shared config at the repo root; format on save and in CI.                                                                               |
| Linting    | ESLint with `typescript-eslint` strict + stylistic rules; `dependency-cruiser` for layer rules; zero warnings in CI.                                  |
| Commits    | Conventional Commits (`feat:`, `fix:`, `docs:`…), small and focused; checked by commitlint.                                                           |
| Tests      | Tests describe behaviour in plain names (`closes the round and opens the next one`), not implementation.                                              |

### Documentation

| File                      | Audience     | Content                                                                                        |
| ------------------------- | ------------ | ---------------------------------------------------------------------------------------------- |
| `README.md`               | Users        | What it is, a screenshot, install, quick start, similar projects. Short and plain.             |
| `CONTRIBUTING.md`         | Contributors | Setup, scripts, folder map, commit and PR rules.                                               |
| `docs/adr/`               | Maintainers  | One Architecture Decision Record per significant choice (e.g. ADR-001 hexagonal architecture). |
| `CLAUDE.md` / `AGENTS.md` | AI agents    | Architecture rules, layer boundaries, naming and test conventions, commands, what never to do. |
| Package `README.md`       | Both         | One per package: its responsibility, public API, what it may depend on.                        |

### Working agreement

- **AI attribution:** commits written with Claude end with a `Co-Authored-By: Claude` trailer; commits written by hand carry none. The README has one line under Acknowledgments: "Built with the help of Claude (Anthropic)."
- **Saving progress:** every work session ends with its work committed and pushed. Unfinished work goes on a `wip/<topic>` branch, never only in a local stash.
- **Progress log:** `docs/PROGRESS.md` records, per session, what was done, what is next, and open decisions, so any session (human or agent) can resume from it.

## Similar projects

See the [README](../README.md#similar-projects).

## Open questions

- [ ] Diff library: `@git-diff-view/react` or `react-diff-view`? Decide with a spike on a 100+ file diff.
- [ ] Where does the DB live: one global file in the user config folder, or one per repo inside `.git/`?
- [ ] Agent export format: XML-like tags, Markdown, or both?
- [ ] Should uncommitted working-tree changes be a review target in v0.1 or later?
- [ ] npm name: is `pairview` free, or publish as `@mickelangelopohren/pairview`?
- [ ] License: MIT?
