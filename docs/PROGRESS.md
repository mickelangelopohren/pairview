# Progress log

One entry per work session, newest first. Each entry says what was done, what is next, and which decisions are open, so any session (human or agent) can resume from here.

## 2026-12-15 — Session 11: steady timers, install docs, longer listening

**Done**

- #52: the retries for SQLite's lock time out on `performance.now()`, not `Date.now()`, so a jump of the system clock (WSL syncs it with Windows) no longer ends them early. This is the likely cause of the one-off failure of "keeps trying for the whole lock timeout"; that failure was not reproduced directly.
- #54: the same fix for two page timers: `start_review` waiting for the page it started, and the 5-second grace time before the page closes.
- #53: install, use and update steps in the README, checked on a fresh clone (`pnpm setup` and a full review in a Claude session were not run there), and an updated CLAUDE.md.
- #55: `pairview wait` listens for 8 hours, up from 60 minutes. Not tested yet in a real Claude session: a wait longer than 90 minutes, and one across a sleep.
- #57: the `pairview` npm package (0.1.0) and the MIT license. Packed, installed in a clean folder, and started and ended a review with it. Not tested yet: sending a review to Claude from the installed package, and adding the plugin from GitHub as its README says.
- #58: the release workflow: a version tag runs the checks, publishes to npm and creates the GitHub release. Its check, build, pack and start steps ran locally; publishing and creating the release need a real tag.
- The user published 0.1.0 by hand. It installs from npm in a clean folder and starts. The workflow is set as the package's trusted publisher on npm.
- 0.1.1: the main README installs from npm; running from a clone moved to CONTRIBUTING.md.

**Decided**

- Time when the computer is asleep does not count towards the idle limit. On WSL, over a sleep of about 6.5 minutes, `Date.now()` counted all of it and `performance.now()` none.
- License: MIT.
- The `pairview` npm package lists its npm libraries as dependencies, so their fixes reach users without a new Pairview release; only the workspace packages are bundled into it. Bundling everything also worked in the spike (1 package instead of 141), so it can be switched to later.
- Releases: pushing a version tag will make GitHub publish to npm and create the GitHub release. The user publishes the first version by hand.

**Next**

1. Push the tag `v0.1.1` to test the release workflow, before 2026-12-17 22:56 UTC, when npm's trusted publisher setting expires unless it has published.
2. The rest of v0.2 in the spec: replying to comments, resolving them, and comment status. Settle the behaviour before building.

**Open decisions**

- Native Windows: is it a target? The real `pairview` is not tested there.
- macOS: not tested.

## 2026-12-14 — Session 10: reviews reach the session after /clear

**Done**

- Found why `start_review` after `/clear` lost sent reviews: the MCP server keeps the session id it started with and was never told Claude's pid, so it saved the review under an id the Stop hook no longer has.
- Spiked four fixes in real Claude sessions, on Linux (WSL) and native Windows: the server's parent pid, a parent search that skips `cmd.exe`, a PostToolUse hook after `start_review`, and a SessionStart hook. The parent pid fails on Windows, where pnpm's `.cmd` launcher keeps `cmd.exe` between Claude and the server. The other three worked in every case tried: start after `/clear`, start from a chat request, and a resumed chat.
- Fix: the plugin's SessionStart hook runs `pairview session-start` on startup, resume and `/clear`. It records which Claude process runs each session id, one file per session in the config folder's `agent-sessions/`, and removes those of Claude processes that have exited. `start_review` and `end_review` look up the pid for the server's session id at each call. Plugin version 0.0.1.
- Checked end to end with the real plugin and `pairview`: `/clear`, start, `/clear`, send a review: Claude was woken and fixed it. The same steps on `main` saved no pid and never woke Claude.
- Merged (#50), updated the installed plugin to 0.0.1 and tested by hand in the VS Code extension: `/clear`, then start, then a sent review woke the session; after a second `/clear`, the next review woke it too. The review was saved with Claude's pid from the start.
- `/plugin` is not available in the VS Code extension. The plugin is updated from a terminal: `claude plugin marketplace update pairview`, then `claude plugin update pairview@pairview`, then a new session.

**Decided**

- Use the SessionStart hook: one way on every OS, with no process search.
- Its entries are files in the config folder, not SQLite: like the waiter claims and the address file, they are Claude-specific and short-lived, and only the CLI reads them (ADR-005). Reviews stay in SQLite.
- Entries are removed when a session starts and finds their Claude process gone. Not by the SessionEnd hook: it also runs on `/clear`, which would remove the entry the server still needs.
- For bugs or choices that hinge on facts not known for sure, spike several candidate fixes side by side and decide from the results.

**Next**

1. Install docs in the README: clone, build, `pnpm link --global`, add the marketplace, install the plugin, and how to update it (the `claude plugin` commands above). Name pnpm 10: pnpm 12 removed `pnpm link --global`.
2. Reserve the `pairview` name on npm, with a small real early version (the user publishes it).
3. Fix a flaky test: `write-ahead-log.test.ts` "keeps trying for the whole lock timeout" failed once (it stopped retrying after 50 ms of 300) and passed 8 reruns. Likely cause, a guess: `useWriteAheadLog` times its deadline with `Date.now()`, so a jump of the wall clock (WSL syncs it with Windows) ends the retries early. A steady clock (`performance.now()`) would fix the code, not only the test.

**Open decisions**

- Native Windows: the SessionStart hook worked there in the spike, but the real `pairview` (the waiter, paths, opening the browser) is not tested on Windows. Is native Windows a target?
- macOS: not tested.

## 2026-12-13 — Session 9: Pairview opens and closes itself

**Done**

- The page writes its address, with the token, to the config folder (#41). `start_review` opens the review in the browser (#42), and starts the page first when none is running (#43).
- A page started by `start_review` stops by itself (#44) and tells the browser it is closing (#45).
- #46: after ending a review in such a page, the browser shows "Review ended. Pairview is closing." When the page cannot be reached, the message says to ask the agent to start a review or to run `pairview` in a terminal.
- #46: the page stops once the reviews it has shown have ended, not once every review has. `start_review` starts it with `--for-review <id>`, which replaces `--until-reviews-end`; reviews left active in other projects no longer keep it running. Tested by hand in the terminal, the browser and the VS Code extension.
- #47: `list_reviews` says whether each review is active or ended, and when it ended. Ended reviews stay in the list (ADR-004).
- #48: the Claude Code plugin, in `plugins/claude-code` and listed in the repo's marketplace. It holds the Stop hook (`pairview wait`), the MCP server (`pairview mcp`, named `review`, so tools show as "Plugin Pairview Review") and the `/pairview:start-review` and `/pairview:end-review` commands. Tested by hand in the VS Code extension: install, start, a sent review woke the session, end.
- #49: the send dialog closes once the round is sent; the "Copy it and paste it to your agent" step is gone. The Copy for agent button stays in the top bar.

**Decided**

- Reviews are individual. A page started by `start_review` follows the reviews it opened: when you are done with a review, you end it, and the page closes. One page serves every review it opens, so it waits until all of them have ended, and never cuts off a review still going. A review left active in another project never keeps it running.
- This replaces Session 8's "the page stops once no active review is left". #44 built that rule, which treated all reviews as one shared thing, so #46 had to undo parts of it. Lesson: settle what a rule counts before building it.
- Pairview is used from a clone of the repo, in the Claude desktop app and the VS Code extension, which both run Claude Code, so one plugin covers both. The plugin runs the `pairview` command, which a clone provides with `pnpm link --global`. Pairview is not meant as a project dependency, but the npm name can be reserved.
- The "Copy it and paste it to your agent" popup after Send review goes away: with the plugin, the review reaches the agent by itself. The Copy for agent button stays, for agents that cannot be woken (ADR-005).

**Next**

1. Fix `start_review` after `/clear`. `/clear` gives the chat a new session id but keeps the MCP server, which still has the old one, so the listening stores the old id with no agent pid, and the waiter, with the new id, never matches it: sent reviews are not delivered.
2. Install docs in the README: clone, build, `pnpm link --global`, add the marketplace, install the plugin.
3. Reserve the `pairview` name on npm, with a small real early version (the user publishes it).

**Open decisions**

- macOS: the hook way of finding Claude's pid is not tested there.

## 2026-12-12 — Session 8: review session build

**Done**

- Ended reviews: core (#31), storage with one active review per target (#32), the end route and user settings (#33), and "End review" in the web app with the ended review shown read-only (#34). Two settings, "Ask before ending a review" and "Ask before ending a review with unsent comments", both on by default; "Don't ask again" turns off the one for its case.
- Listening per review: core (#35) and storage (#36). Ending a review stops whoever listens to it.
- Wrote ADR-005, "Agent-neutral review sessions": core and storage name only agent sessions (`sessionId`, `agentPid`); what is specific to Claude Code (`CLAUDE_PID`, `CLAUDE_CODE_SESSION_ID`, the hook's stdin, exit codes, texts) lives in the CLI and the plugin.
- `pairview wait` for the Stop hook (#37): records the agent pid, polls for a sent round, wakes Claude with it (exit 2), stops listening after the idle limit (default 60 minutes), and ends quietly otherwise. One waiter per agent session, through a claim file in the config folder; no waiter signals another.
- `start_review` and `end_review` tools of `pairview mcp` (#38), with core `startReviewSession` and `endListenedReview`. Without branches, start compares the current branch with the default base. End asks the agent to check with the user first when there are unsent comments, unless that setting is off.
- A link that opens a given review, `#token=…&review=<id>` (#39), also for a project outside the projects folder.

**Decided**

- The review belongs to the project, not to an agent session: the agent is a means to a goal. A review started with Claude could go on with another agent.
- Pairview runs while there is a review to do. `start_review` starts the web page when it is not running and opens the review; the page stops when the user ends the review (in the page or by asking an agent), once no active review is left. An agent session closing does not stop it.
- So that any agent session can find the running page, the page writes its address, with the token, to a file in the config folder that only the user can read, and removes it when it stops.
- Not now: a note in the page that no agent is listening when a review is sent. Rounds sent while nobody listens are delivered when a session starts the review again. Add the note only if the need shows.

**Next**

1. PR 7b-2: the page writes its address file; `start_review` opens the review in the browser (`$BROWSER`, `wslview`, `xdg-open`), starting the page first when it is not running.
2. PR 7b-3: the page stops when the user ends the last active review.
3. PR 8: the Claude Code plugin (Stop hook, `pairview mcp`, start and end commands) and install docs. Check there whether `/clear` restarts MCP servers: if not, a `start_review` after `/clear` stores the old session id.
4. Prepare v0.1 for npm.

**Open decisions**

- macOS: the hook way of finding Claude's pid is not tested there.
- Revise library choices (such as an ORM) at some point, not now.

## 2026-12-12 — Session 7: review session spikes finished

**Done**

- Merged the Session 6 notes (PR #27). Moved the spike scripts and logs out of the repo.
- Spike test: start and end as tools of an MCP server, with the server started directly, through a shell and through npx. Two sessions, `/clear` mid-review, reconnect, end, end then start again, chat, busy, close, kill and idle all passed, with no waiter left running. Opus ended the review when asked in the chat, with only the MCP rule allowed (2 of 2; with the Bash command, 0 of 2).
- Found: MCP servers get `CLAUDE_CODE_SESSION_ID` but not `CLAUDE_PID`. Under npx, finding Claude by process name picked `npm exec`, and a review sent after `/clear` was lost.
- Found: two ways find Claude's pid under every launch. The Stop hook records `CLAUDE_PID` the first time it runs for the listening session, or the server walks up its parents to the first one without its session id (Linux only).
- Decided: start and end are tools of `pairview mcp`. The start tool stores the session id; the Stop hook records the Claude pid. The waiter stays a CLI command, `pairview wait`, since hooks run commands.
- Spike tests run by Claude: a review arrived after a 90-minute wait; the 1-hour idle limit ran out on time and told the user; two sessions on two projects each woke only for their own; the main tests passed with Opus (11 of 11).
- Spike tests run with the user: in the real VS Code panel a woken turn shows as "Stop hook feedback", without the review's text; in "Ask before edits" mode the woken turn stops at the edit prompt and the user can approve it; closing a desktop session stops its waiter.
- Spike test: the hook, MCP server and commands work from a plugin (12 of 12 main tests, and by hand in VS Code). Commands get the plugin's prefix (`/pairview:start-review`), tools are named `mcp__plugin_<plugin>_<server>__<tool>`, and a plugin cannot ship allow rules, so ending from a request in the chat asks once per project. A new folder still shows Claude Code's general trust prompt, which lists nothing the plugin adds.
- So the Claude Code plugin chosen in Session 1 can hold the whole review session: the Stop hook, `pairview mcp` and the start and end commands.
- Found for the build: `start_review` must open the browser; Claude's reply should restate the comments it fixed, since the panel hides them; texts must name the plugin's real commands; the start text must say plainly what ends a review. In Auto mode Claude may edit through Bash without a prompt.

- Wrote ADR-004, "An ended review is over", and updated the spec. A review is active or ended; ended reviews are read-only and never reopened, and the pair's next review is a new one. Both the agent and the web app can end a review. Ending with unsent comments asks once, unless the setting "Ask before ending a review with unsent comments" is off; the comments stay in the ended review, read-only.

**Next**

1. Build the review session in small PRs: ended reviews in core and storage, listening state in core and storage, `pairview wait` for the Stop hook, the `start_review` and `end_review` MCP tools, then the plugin.
2. A link that opens a given review in the web app, so `start_review` can open the review itself, not the start page.
3. Prepare v0.1 for npm.

**Open decisions**

- macOS: the hook way of finding Claude's pid should work there, but it is not tested.

## 2026-12-10 — Session 6: review loop spikes

**Done**

- Added `pairview mcp`, so agents can read sent reviews.
- Spike review-loop: a Stop hook with `asyncRewake` wakes Claude when a review is sent, 2–11 s from Send review to fix.
- Spike review-session: a review is started in one Claude session with `/start-review` and ended with `/end-review` or a request in the chat. Only that session wakes, reconnect hands the review to a new session, and the waiter never stays running. All passed four times in VS Code mode, and every step once by hand in the Windows desktop app, whose Code tab runs Claude Code inside WSL.
- Found: a Bash command with a variable is refused; ending from a request in the chat needs the end command allowed, in a trusted folder; the waiter must watch `CLAUDE_PID`, not a process name.
- Decided: a review is started explicitly in one session. The waiter stops when the session closes, when the review ends, or after an idle limit. The review itself does not expire.
- Decided: an ended review is over. Starting again creates a new review in Pairview, unless the user asks for an old one. This changes the spec (reopening the same pair resumes it) and needs an ADR.
- Found: `/clear` changes the session id, so the review is tied to the Claude process too.
- Spikes are kept outside this repo: their scripts, logs and results are prototypes and evidence, not product code.

**Next**

1. Run the spike tests still to do. Claude alone: MCP start and end tools (decides MCP or CLI), idle limits of hours, two projects at once, the main tests with Opus. With the user: "ask before edits" mode, the real VS Code panel, closing a desktop session while its waiter waits. Then: the hook installed through a plugin.
2. Build the review session for real, in small PRs: listening state in core and storage, `pairview wait` for the Stop hook, start and end as MCP tools or commands, and the plugin's install settings (hook, permission for the end command).
3. A link that opens a given review in the web app, so `/start-review` can open the review itself, not the start page.
4. Prepare v0.1 for npm.

**Open decisions**

- Start and end as MCP tools (recommended) or CLI commands; an MCP start tool is not tested yet.

## 2026-12-09 — Session 5: web app tests

**Done**

- Merged the start page fix (PR #14) and the web app's tests in five PRs: top bar and file list (#15), comments (#16), file card (#17), code view (#18), whole review page (#19).
- Checked each test by breaking the code it covers and seeing it fail. This found three gaps, now covered: searching paths with capital letters, `watchRows` merging changes made at separate moments, and where the comment form opens after dragging upwards.
- Found: `Math.max` in `CodeView`'s `openForm` changes nothing, since git-diff-view already gives the selected lines in order.
- Added: selecting a word in a file's code highlights its other uses in that file, with the browser's CSS Custom Highlight API. Whole words only, case-sensitive, one file at a time (PR #20). In the dimmed theme it is a little weak, but kept as is for now.
- Fixed: the top bar buttons no longer move when Refresh diff or Copy for agent changes its label (PR #21).
- Decided: the MCP server uses the official `@modelcontextprotocol/sdk`, in its own package only.
- Checked that two processes can share the database, with two writers and a reader as separate processes: no lost changes and no errors. Decided: SQLite runs in WAL mode, so a process reading never waits for one writing.

**Next**

1. Let Claude Code read sent reviews, so that they need no copy and paste. Start with reading only, in small PRs: a `listReviews` use case in core, the MCP server, the Claude Code plugin, then docs and an ADR.
2. Prepare v0.1 for npm.

**Open decisions**

- If Pairview runs on Windows and Claude Code in WSL, each uses its own config folder, so they would not share reviews. Not tested.
- Same as session 4.

## 2026-12-08 — Session 4: web UI

**Done**

- Merged the local server (PR #11).
- Built the web UI in `packages/ui/web`, with its HTTP client in `packages/ui/client-http`. The CLI builds and serves it.
- Decided: `@git-diff-view/react` draws the diffs and Shiki colors the code. No state or data library is needed.
- Decided: a comment can cover several lines.
- Decided: no Server-Driven UI.
- The text copied for the agent names the project.
- The projects folder can be changed from the start page.

- Decided: everything has automated tests. The web app's run in a real browser, with Vitest and Playwright.

**Next**

1. Finish the web app's tests: top bar and file list, files and comments, full reviews.
2. Let Claude Code read sent reviews, so that they need no copy and paste. Start with reading only.
3. Prepare v0.1 for npm.

**Open decisions**

- A preview of Markdown files, which needs a library.
- Changes to a file's permissions only are not shown.
- Submodules, renames, v0.2 replies and the license: same as session 3.

## 2026-12-07 — Session 3: core domain

**Done**

- Merged the scaffold (PR #1) and the core purity check fix (PR #2).
- Implemented `core/domain` as pure functions over immutable types, with unit tests: Review, Round, Comment, FileState.
- Decided: rounds compare file snapshots taken by "Send review", not commits, so no commit is needed between rounds.
- Decided: Pairview only reads git, and stores its data in the user config folder, never in the reviewed project.
- Decided: uncommitted changes are included when head is the current branch.
- Updated the spec to match.
- Merged the core domain (PR #3).
- Implemented the pairing loop in `core/application`, with the ports it needs and in-memory fakes: openReview, refreshReview, addComment, editComment, deleteComment, setViewed, sendReview.
- Decided: opening and refreshing take the snapshot, and Send refers to it by id, so a round holds exactly what was on screen.
- Decided: `ReviewRepository` updates must be atomic, so simultaneous actions cannot overwrite each other.
- Merged the pairing loop (PR #4) and the CI actions update (PR #5).
- Implemented the use cases that show changes: listProjects, listRefs, getChangedFiles, getFileDiff, getFileContent.
- Decided: snapshots keep text only. Binary files are tracked by hash and shown without lines.
- Decided: a file keeps showing the comments of every round, so fixes can be checked against earlier feedback.
- Merged the use cases that show changes (PR #6).
- Implemented exportForAgent, the last v0.1 use case. Decided: the export format is Markdown.
- Merged exportForAgent (PR #7).
- Built the `git-cli` adapter, tested against temporary git projects, including that it never writes to `.git`.
- Packages import each other's source in development through the `@pairview/source` export condition, so checks need no build.
- Merged `git-cli` (PR #8) and built the `line-diff` adapter, using the `diff` library.
- Merged `line-diff` (PR #9) and built the `storage-sqlite` adapter, using Node's built-in SQLite (ADR-002).
- Merged `storage-sqlite` (PR #10) and built the local server in `apps/cli`, with its API contract in `packages/shared`.
- Decided: the session token goes in the URL fragment, and API calls send it as a bearer token.
- Decided: TypeBox instead of Zod, because Fastify validates its schemas natively.

**Next**

1. Pick the diff library with a spike, then build the web UI and serve it from the CLI.

**Open decisions**

- Diff library: `@git-diff-view/react` or `react-diff-view` (spike needed).
- Submodules: changes inside them are not shown.
- Renames: the spec lists status R, but core shows a rename as a deleted file plus an added one for now.
- v0.2: how the AI replies to and resolves comments, since sent rounds are read-only.
- License (MIT suggested).

## 2026-12-07 — Session 2: monorepo scaffold

**Done**

- pnpm workspace with `packages/core` (empty public API, README).
- Strict TypeScript base config, Prettier, ESLint (typescript-eslint strict + stylistic, type-checked), Vitest.
- dependency-cruiser rules: core is pure, adapters never import apps/ui, no circular imports.
- commitlint (Conventional Commits) and a GitHub Actions CI running `format`, `lint`, `typecheck`, `test`, `deps:check` and commitlint on PRs.
- `CLAUDE.md`, `CONTRIBUTING.md` and ADR-001 (hexagonal architecture).
- Dev dependencies installed, `pnpm-lock.yaml` committed, `pnpm check` passes locally.
- Decided: TypeScript stays on 6.0 (`~6.0`). typescript-eslint and dependency-cruiser do not support 7.0.
- Decided: Node.js 26 LTS. The VS Code extension may need a lower build target, since it runs on the Node version bundled with VS Code.
- Decided: tests live in each package's `tests/` folder, split by type, not next to the code.
- Decided: dependency-cruiser (not eslint-plugin-boundaries) for layer rules.

**Next**

1. Open a PR for `chore/scaffold`, make CI green, merge.
2. Implement `core/domain`: Review, Round, Comment, FileState and their invariants, with tests.
3. Define the ports in `core/ports`.

**Open decisions**

- Same as session 1.

## 2026-12-07 — Session 1: idea and spec

**Done**

- Defined the project: a local review tool for AI-assisted code, with review rounds.
- Chose the name **Pairview**.
- Chose the architecture: hexagonal (ports and adapters) in a pnpm monorepo, with one core and three shells (local CLI, Claude Code plugin, VS Code extension).
- Chose the stack: TypeScript, React + Vite, Fastify, SQLite, Shiki.
- Wrote the v0.1 spec: [docs/spec.md](spec.md).
- Agreed on engineering principles (Clean Code, SOLID, Prettier, ESLint, Conventional Commits) and on documentation for humans and agents.
- Set up the repo and connected the Claude GitHub app with push access, so AI-assisted sessions can commit directly.

**Next**

1. Scaffold the monorepo: pnpm workspaces, TypeScript config, Prettier, ESLint, Vitest, commitlint, CI.
2. Write `CLAUDE.md`, `CONTRIBUTING.md` and ADR-001 (hexagonal architecture).
3. Implement `core/domain` (Review, Round, Comment, FileState) with tests.

**Open decisions**

- Diff library: `@git-diff-view/react` or `react-diff-view` (spike needed).
- Database location: one global file, or one per repo inside `.git/`.
- Agent export format: XML-like tags, Markdown, or both.
- Uncommitted changes as a review target: v0.1 or later.
- License (MIT suggested).
