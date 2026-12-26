# Pairview — Spec v0.1

Status: draft · 2026-12-07

## Overview

Pairview is a local, GitHub-style review tool for AI-assisted code: you review the agent's changes in rounds, leave inline comments and send them to the agent, and each new round shows only what changed since the last one, with a toggle back to the full comparison.

The point is a fast pairing loop: the AI edits, the developer comments on lines, the AI adjusts, and the developer checks only the adjustments. No commits are needed between rounds.

It is a personal open-source project, built to fit one developer's review workflow first. Others are welcome to use it; there is no commercial goal.

**Goals**

- Review a branch diff quickly, with GitHub-like navigation: file tree, per-file diff, viewed state, inline comments.
- Make review rounds first-class: send a review, and the next round shows only the changes since then.
- Keep all review logic in one core, reused by three shells: a local CLI, a Claude Code plugin and a VS Code extension.
- Serve as a portfolio example of hexagonal architecture with enforced boundaries.

**Non-goals**

- Managing git. Pairview only reads it.
- Replacing GitHub or GitLab pull requests, or syncing comments to them.
- Running AI reviews itself; the agent is a consumer of the review, not part of Pairview.
- Multi-user collaboration or any hosted/cloud component.

## Scope

v0.1 is the local CLI shell, good enough for daily use. The other shells come after the core is stable.

### v0.1 — local CLI (MVP)

| Feature         | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project picker  | Scan a root folder for git repos; pick one. The root is configurable and remembered. Projects with changes to review come first, then the last edited. Repeated names show their parent folder.                                                                                                                                                                                                                                                                                                                                                       |
| Branch compare  | Pick "compare with" (head, default: current branch) and "compare to" (base, default: `origin/<default branch>`). Diff uses the merge base. When head is the current branch, uncommitted changes are included.                                                                                                                                                                                                                                                                                                                                         |
| File tree       | Folder tree of changed files with status A / M / D / R and a viewed counter ("0 of 118 viewed").                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| File view       | Per file: Diff or full File, plus "Show all files as" in settings, remembered. Unified view first; split view later. Markdown files also have a Preview: the new version as it reads, Mermaid diagrams included, with the changed blocks marked. Images show as pictures, the old one beside the new one, marked as new, replaced or deleted; SVG images do in their Preview. PDF files open in the browser's own viewer (ADR-011). Neither has a Diff and File to choose from, except SVG images. A label tells when the encoding of a file changed. |
| Viewed          | Checkbox per file. Stored with the file's content hash; un-checks itself when the file changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Inline comments | Comment on any line of the diff (added, removed or context), or on the blocks and code lines of a Markdown preview, which saves their source lines. The Comment button of a file comments on all of it, also when it is not text. Edit and delete. Count shown per file.                                                                                                                                                                                                                                                                              |
| Refresh diff    | Re-read the files without losing comments or viewed state.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Send review     | Register the round for the AI to read: its comments plus a snapshot of the files. The round becomes read-only and the next one opens. Never creates a commit.                                                                                                                                                                                                                                                                                                                                                                                         |
| Rounds          | Round 2+ shows only what changed since the last snapshot, with a toggle to switch between "since last round" and "full comparison" at any time. The choice is remembered per review.                                                                                                                                                                                                                                                                                                                                                                  |
| Copy for agent  | Copy the comments of the last sent round as Markdown, grouped by file, with each line number and its code, or "Whole file".                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Themes          | UI theme (dark / light) and a separate code theme ("match page" or a Shiki theme).                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

### Later

| Version | Adds                                                                                                                                                       |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v0.2    | MCP server + Claude Code plugin: read sent comments, start and end a review session (ADR-004), reply, resolve. Comment status (open / replied / resolved). |
| v0.3    | VS Code extension: webview with the same UI, jump-to-file, optional native Comments API.                                                                   |
| Backlog | Split diff view, keyboard shortcuts, search in diff, export to Markdown.                                                                                   |

## Domain model

A Review belongs to one repo and one base/head pair; it holds Rounds, and each Round holds the Comments made during it. File viewed state lives on the Review. A Review is active until it is ended; an ended Review is over and read-only (ADR-004).

| Entity    | Key fields                                                                                           | Notes                                                                                                                                                                                                                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review    | id, repoPath, baseRef, headRef, createdAt, status (active / ended), endedAt, approval                | At most one active Review per (repoPath, baseRef, headRef). Reopening the pair resumes the active one, or creates a new one if there is none. An ended Review is never reopened. `approval` holds what the user wrote when approving; null when the Review ended without an approval (ADR-006).                   |
| Round     | id, number, status (open / sent), baseSnapshotId, startedAt, comments; once sent: snapshotId, sentAt | `baseSnapshotId` is where the round starts; null in round 1, which starts at the base branch. `snapshotId` is saved by "Send review".                                                                                                                                                                             |
| Comment   | id, path, side (old / new), line, codeLines, body, createdAt, updatedAt                              | Covers one or more lines, starting at `line`. `codeLines` = their text when commented, used to detect outdated comments. A comment on the whole file has `wholeFile: true` and no side, line or codeLines. Status (open / replied / resolved) arrives in v0.2.                                                    |
| FileState | path, viewedContentHash                                                                              | Exists only for files marked as viewed. A null hash means the file was viewed as deleted.                                                                                                                                                                                                                         |
| Snapshot  | id, files that differ from the base branch, with their content                                       | The files as the developer saw them when sending the review. Kept by Pairview, never in git.                                                                                                                                                                                                                      |
| Listening | reviewId, sessionId, agentPid, startedAt, stoppedAt, deliveredRoundIds                               | An agent session waiting for the rounds sent in one Review. `agentPid` may be recorded after the start, since some agents change the session id while the process goes on. Kept after it stops, so a session that reconnects gets the rounds sent meanwhile. Agent-neutral; each agent gets an adapter (ADR-005). |

Value objects (no identity): `ReviewTarget` (repoPath, baseRef, headRef), `FileVersion` (contentHash, text), `FileDiff` (path, status, binary, encodingChanged, onlyEncodingChanged, hunks, oldLines, newLines, comments), `Hunk`, `DiffLine` (kind, oldLine, newLine, text), `LineRange` (path, side, line, codeLines), `WholeFile` (path, wholeFile).

### Invariants

1. An active Review always has exactly one open Round. An ended Review keeps its last open Round, with any unsent comments, but it is never sent.
2. Comments are added, edited or deleted only in the open Round of an active Review; sent Rounds and ended Reviews are read-only. A Comment cannot be blank.
3. Round 1 compares `merge-base(base, head)` with the current files. Round N+1 compares Round N's snapshot with the current files. No commit is needed between rounds.
4. Sending a review snapshots the files as last loaded on screen, so edits the developer has not seen appear in the next Round, which opens immediately.
5. A Comment whose `codeLines` no longer match the current text of those lines is shown as outdated, never silently moved or dropped. One on the whole file is never outdated.
6. A file shows as viewed only while its current content hash equals `viewedContentHash`.
7. Pairview never changes git: no commits, branches, staging, stashes or fetches, and nothing written inside `.git`.
8. Reviews, comments and snapshots are stored in the user config folder, never inside the reviewed project, so they cannot be committed.
9. Ending a Review whose open Round has comments needs the user's confirmation. The web app asks before ending, unless the setting for the case is off: "Ask before ending a review", or "Ask before ending a review with unsent comments" (ADR-004).
10. Approving a Review ends it, under the same confirmation as rule 9, and keeps an optional message for the agent. Its Listening goes on, so that the approval can still reach the agent session (ADR-006).
11. A Review has at most one active Listening, and a session listens to at most one Review: starting takes over. Each sent Round reaches the listening session at most once; Rounds sent before a Review was first listened to are never delivered.

## Use cases and ports

The core exposes use cases to the shells and depends only on driven ports; every shell calls the same use cases.

### Use cases (`core/application`)

| Use case                    | Input                                           | Output                                                                                                                        |
| --------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| listProjects                | rootDir                                         | repos found under rootDir, each with its last edit and whether it has changes                                                 |
| listRefs                    | repoPath                                        | local and remote branches, current branch, default base (a local branch when there is no remote one)                          |
| openReview                  | repoPath, baseRef, headRef                      | the active Review (resumed, or created if there is none) + Snapshot of the files on screen                                    |
| refreshReview               | reviewId                                        | Review + new Snapshot of the files on screen                                                                                  |
| getChangedFiles             | reviewId, snapshotId, mode (round / full)       | summaries of changed files, and of those with comments unsent or sent in the last round                                       |
| getFileDiff                 | reviewId, snapshotId, path, mode                | FileDiff with hunks + comments of every round on it                                                                           |
| getFileBytes                | reviewId, snapshotId, path, mode                | the old and new bytes of a file, each null when it can no longer be read (ADR-010)                                            |
| getFileContent              | reviewId, snapshotId, path                      | full file as loaded + comments of every round on it                                                                           |
| setViewed                   | reviewId, path, viewed, contentHash             | updated Review                                                                                                                |
| addComment                  | reviewId, roundId, LineRange or WholeFile, body | updated Review                                                                                                                |
| editComment / deleteComment | reviewId, commentId, body (edit only)           | updated Review                                                                                                                |
| sendReview                  | reviewId, roundId, snapshotId                   | Review with the sent Round + new open Round                                                                                   |
| exportForAgent              | reviewId, roundId? (default: last sent)         | Markdown text of the round's comments                                                                                         |
| findReview                  | reviewId                                        | the Review, or `review-not-found`                                                                                             |
| listReviews                 | repoPath                                        | the project's reviews, active and ended, last sent first, with their sent rounds                                              |
| endReview                   | reviewId, allowUnsentComments                   | the ended Review, or `unsent-comments` when its open Round has comments and `allowUnsentComments` is false                    |
| approveReview               | reviewId, message, allowUnsentComments          | the ended Review with its approval, or `unsent-comments` as in endReview                                                      |
| findLastApproval            | repoPath                                        | what the user wrote the last time they approved a review of the project, or none                                              |
| startListening              | reviewId, sessionId, agentPid?                  | the Listening; the session takes over the Review and stops listening to any other                                             |
| stopListening               | sessionId, agentPid?                            | the stopped Listening, or `not-listening` when the session no longer listens                                                  |
| recordAgentPid              | sessionId, agentPid                             | the Listening with the agent pid of its session                                                                               |
| startReviewSession          | repoPath, baseRef?, headRef?, sessionId         | the active Review of the branches (or a new one) and its Listening; refs left out are the current branch and the default base |
| endListenedReview           | sessionId, agentPid?, allowUnsentComments       | endReview on the Review the session listens to, or `not-listening`                                                            |
| takeApproval                | sessionId, agentPid?                            | the approval of the Review the session listens to, which stops the Listening, or none; a Round not delivered yet goes first   |
| takeUndeliveredRound        | sessionId, agentPid?                            | the next sent Round the session has not had, marked delivered, or none                                                        |

### Driven ports (`core/ports`)

| Port                  | Responsibility                                                                                                 | v0.1 adapter                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `GitPort`             | read only: find repos, list refs, merge-base, diff, read files and their hashes, including uncommitted changes | `adapters/git-cli` (`execFile('git', args)`) |
| `ReviewRepository`    | persist Reviews, Rounds, Comments, FileStates                                                                  | `adapters/storage-sqlite`                    |
| `ListeningRepository` | persist Listenings, one per Review; update atomically so a Round is delivered once                             | `adapters/storage-sqlite`                    |
| `SnapshotStore`       | save, read and clean up Snapshots                                                                              | `adapters/storage-sqlite`                    |
| `Clock`               | current time                                                                                                   | system clock (fake in tests)                 |
| `LineDiff`            | compare two versions of a file line by line                                                                    | `adapters/line-diff` (`diff` library)        |
| `IdGenerator`         | new ids                                                                                                        | `crypto.randomUUID`                          |

### Frontend port (`ui/web`)

`ReviewClient` mirrors the use cases the app needs. The React app depends only on this interface; `client-http` implements it over HTTP for the CLI, `client-vscode` over `postMessage` for the extension.

## Architecture

Pairview uses ports and adapters: all review logic lives in `core`, and each shell is a thin composition root that wires adapters into it.

```mermaid
flowchart TB
  subgraph shells[Shells]
    cli[Local CLI<br/>node:http + React web]
    plugin[Claude Code plugin<br/>pairview mcp + commands]
    vscode[VS Code extension<br/>webview + extension host]
  end
  subgraph core[core: pure TypeScript, no I/O]
    domain[domain<br/>Review, Round, Comment, FileState]
    application[application<br/>use cases]
    ports[ports<br/>GitPort, ReviewRepository, SnapshotStore, LineDiff, Clock, IdGenerator]
  end
  git[git-cli<br/>GitPort via execFile]
  sqlite[storage-sqlite<br/>ReviewRepository, SnapshotStore]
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
    src/ports/           # GitPort, ReviewRepository, SnapshotStore, LineDiff, Clock, IdGenerator
  shared/                # API types + Zod schemas used by server and web
  adapters/
    git-cli/             # GitPort via execFile('git', [...])
    line-diff/           # LineDiff via the diff library
    storage-sqlite/      # ReviewRepository and SnapshotStore via node:sqlite
  ui/
    web/                 # React app, depends on the ReviewClient port
    client-http/         # ReviewClient over HTTP
    client-vscode/       # ReviewClient over postMessage (v0.3)
  apps/
    cli/                 # HTTP server (node:http) + npx launcher, and the page that starts the web app (v0.1);
                         # `pairview mcp`, the MCP server for the Claude Code plugin (v0.2, ADR-003)
    vscode/              # extension host + webview (v0.3)
```

v0.1 builds only `core`, `shared`, the adapters, `web`, `client-http` and `apps/cli`; the other folders are created when their version starts.

## HTTP API (CLI shell)

The CLI serves the React app and a JSON API under `/api` on `127.0.0.1` only. Each route maps to one use case; request and response types live in `packages/shared` and are validated at the boundary with Zod schemas, which the server runs for each route.

| Method | Route                                                  | Use case                                                                                     |
| ------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| GET    | `/api/projects-folder`                                 | none: the folder searched for projects                                                       |
| PUT    | `/api/projects-folder`                                 | none: changes that folder (body: path)                                                       |
| GET    | `/api/settings`                                        | none: the user's settings                                                                    |
| PUT    | `/api/settings`                                        | none: changes them (body: the settings)                                                      |
| GET    | `/api/status`                                          | hasActiveReview: `closing` when started for reviews and none is active                       |
| GET    | `/api/projects`                                        | listProjects                                                                                 |
| GET    | `/api/projects/:repoId/refs`                           | listRefs                                                                                     |
| GET    | `/api/projects/:repoId/last-approval`                  | findLastApproval: its message, empty when there is none                                      |
| POST   | `/api/reviews`                                         | openReview (body: repoId, baseRef, headRef)                                                  |
| GET    | `/api/reviews/:id/target`                              | findReview; what a link needs to open the review, also for a project outside the root folder |
| POST   | `/api/reviews/:id/refresh`                             | refreshReview                                                                                |
| GET    | `/api/reviews/:id/files?snapshotId=&mode=round\|full`  | getChangedFiles                                                                              |
| GET    | `/api/reviews/:id/files/diff?snapshotId=&path=&mode=`  | getFileDiff                                                                                  |
| GET    | `/api/reviews/:id/files/bytes?snapshotId=&path=&mode=` | getFileBytes, in base64                                                                      |
| GET    | `/api/reviews/:id/files/content?snapshotId=&path=`     | getFileContent                                                                               |
| PUT    | `/api/reviews/:id/files/viewed`                        | setViewed (body: path, viewed, contentHash)                                                  |
| POST   | `/api/reviews/:id/comments`                            | addComment                                                                                   |
| PATCH  | `/api/reviews/:id/comments/:commentId`                 | editComment                                                                                  |
| DELETE | `/api/reviews/:id/comments/:commentId`                 | deleteComment                                                                                |
| POST   | `/api/reviews/:id/send`                                | sendReview (body: roundId, snapshotId)                                                       |
| POST   | `/api/reviews/:id/end`                                 | endReview (body: allowUnsentComments)                                                        |
| POST   | `/api/reviews/:id/approve`                             | approveReview (body: message, allowUnsentComments)                                           |
| GET    | `/api/reviews/:id/export?roundId=`                     | exportForAgent                                                                               |

Errors use one shape, `{ code, message, details? }`, with 400 for validation, 404 for unknown ids or refs, 409 for writes to a sent round or an ended review, or for ending or approving a review with unsent comments before the user confirmed, 503 when git cannot run, and 500 only for unexpected failures. `repoId` is an opaque id the server issues from the scanned list, or for the project of a linked review, so clients never choose a project by its path.

## MCP server (`pairview mcp`)

Claude Code installs Pairview together with the plugin, from the plugin's lockfile ([ADR-009](adr/0009-plugin-installs-pairview.md)). The plugin starts every `pairview` command through its launcher, with node and no shell, so it works on Windows computers that block Git Bash or `cmd.exe` ([ADR-008](adr/0008-plugin-needs-only-node-and-git.md)).

Claude Code starts `pairview mcp`, which speaks MCP over stdio and uses the same database as the web app. It lives in the CLI package, so both always run the same version (ADR-003). Two tools read reviews; two start and end a review session in the agent session that started the server, which the server learns from `CLAUDE_CODE_SESSION_ID`:

| Tool           | Input                          | Use case                                    | Answer                                                                    |
| -------------- | ------------------------------ | ------------------------------------------- | ------------------------------------------------------------------------- |
| `list_reviews` | folder (absolute path)         | git `findRepoRoot`, then listReviews        | the project's reviews as JSON, active and ended, the one sent last first  |
| `read_round`   | reviewId, roundId? (last sent) | exportForAgent                              | the round's comments as Markdown, grouped by file                         |
| `start_review` | folder, baseRef?, headRef?     | git `findRepoRoot`, then startReviewSession | the review being listened to, and what ends it                            |
| `end_review`   | endAnyway?                     | endListenedReview                           | that the review ended, or to ask the user first if it has unsent comments |

`start_review` then opens the review in the browser. It finds the web app through the address file the app writes in the config folder; when the app is not running, it starts it in the background, from the same script, and waits up to 10 seconds for its address. A web app started this way runs with `--for-review <id>`: it remembers that review and every review it opens later, checks the database every second, and stops once none of those reviews has been active for 5 seconds, however the last one ended. Active reviews it never opened do not keep it running. A web app the user started keeps running. It tries `$BROWSER`, then `wslview` and `xdg-open` (`open` on macOS, `rundll32 url.dll,FileProtocolHandler` on Windows); when none opens, its answer gives Claude the link for the user.

A web app the user starts prints its link and opens it in the browser the same way, unless given `--no-open`.

`end_review` asks only when the setting "Ask before ending a review with unsent comments" is on.

The server and the hooks can have different session ids: the server keeps the one it was started with, even after `/clear` gives the session a new one, and `claude --continue` gives the server a new id but the hooks the old one. So a review is matched to its session by the pid of the Claude process. The plugin's launcher gives the server that pid in `PAIRVIEW_AGENT_PID`.

A plugin older than that gives no pid. For it, the SessionStart hook runs `pairview session-start` on startup, resume and `/clear`: it records which Claude process (`CLAUDE_PID`) runs that session id, in a file in the config folder's `agent-sessions/`, and removes the files of Claude processes that have exited. `start_review` and `end_review` look up the pid for the server's session id at each call, so after `/clear` the waiter, which has the new session id, still finds the review by the pid. Without a recorded pid, `start_review` stores none, and `pairview wait` records it when the session ids still match.

The session records also say whether the hooks ran. Right before `start_review`, a PreToolUse hook runs `pairview session-start` again, for a plugin loaded in the middle of a session. When no record then names the running Claude process, the hooks did not run, for example because they are turned off in Claude Code's settings. The answer of `start_review` then warns that sent reviews will not arrive by themselves, and how the user can still hand them over.

Expected failures, such as a folder outside any project or a round not sent yet, come back as tool errors that tell the agent what to do next.

## Tech stack and requirements

Everything is TypeScript in a pnpm monorepo; library choices below are the starting picks and can change per ADR.

| Area                | Choice                                                                          |
| ------------------- | ------------------------------------------------------------------------------- |
| Language / runtime  | TypeScript (strict), Node.js LTS                                                |
| Monorepo            | pnpm workspaces, project references                                             |
| Backend (CLI shell) | `node:http` with a small router of our own, Zod for request validation          |
| Git                 | `git` binary via `execFile` (args array, no shell)                              |
| Storage             | SQLite via Node's built-in `node:sqlite`, one DB file in the user config folder |
| Frontend            | React + Vite                                                                    |
| Diff rendering      | `@git-diff-view/react`                                                          |
| Markdown preview    | `react-markdown`, loaded when a preview opens                                   |
| Syntax highlighting | Shiki                                                                           |
| Large diffs         | Files load and draw only when they get near the screen                          |
| Data / UI state     | Plain React, with one `ReviewSession` class for the open review                 |
| Tests               | Vitest; core tested with fake ports; adapters tested against temp git repos     |
| Boundaries          | `dependency-cruiser` rule in CI: `core` imports nothing outside itself          |
| CI                  | GitHub Actions: lint, typecheck, test, boundary check                           |

### Security

- Bind to `127.0.0.1` only; never `0.0.0.0` by default.
- Run git with `execFile` and an args array; validate refs with `git check-ref-format` and resolve them to SHAs before use.
- Run only read-only git commands, with `GIT_OPTIONAL_LOCKS=0` and `diff.autoRefreshIndex=false` so that git does not refresh the index.
- Never run commands configured in the reviewed project, such as git filters (including LFS) or file system monitors.
- Leave git-ignored files, such as `.env`, out of diffs and snapshots.
- Accept only `repoId`s issued by the server; reject paths outside the scanned root.
- Serve the web app with a Content Security Policy, so that code under review can never run in the page.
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
| Tests      | Tests describe behaviour in plain names (`sends the review and opens the next round`), not implementation.                                            |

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

## Similar projects

See the [README](../README.md#similar-projects).

## Open questions

- [x] Diff library? `@git-diff-view/react`.
- [x] Where does the DB live? One global file in the user config folder.
- [x] Agent export format? Markdown.
- [x] Are uncommitted changes part of v0.1? Yes, when head is the current branch.
- [x] npm name? `pairview`. The package bundles its libraries ([ADR-007](adr/0007-bundle-the-libraries.md)).
- [x] License? MIT.
