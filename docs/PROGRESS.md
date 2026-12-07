# Progress log

One entry per work session, newest first. Each entry says what was done, what is next, and which decisions are open, so any session (human or agent) can resume from here.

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
