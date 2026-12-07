# CLAUDE.md

Guidance for AI agents working in this repository. Humans: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Start here

1. Read [docs/PROGRESS.md](docs/PROGRESS.md) to see what was done last and what is next.
2. Read [docs/spec.md](docs/spec.md) for scope, domain model, use cases and API.
3. Check [docs/adr/](docs/adr/) before changing architecture.

## What Pairview is

A local, GitHub-style review tool for AI-assisted code, with review rounds. TypeScript pnpm monorepo, hexagonal architecture: one `core`, adapters that implement its ports, and thin shells (CLI, MCP server, VS Code extension).

## Architecture rules (enforced in CI)

- `packages/core` imports **nothing** outside itself: no Node built-ins, no npm packages, no other workspace packages.
- Adapters (`packages/adapters/*`) implement core ports. They never import from `packages/apps` or `packages/ui`.
- Shells (`packages/apps/*`) are composition roots: they wire adapters into core use cases and hold no business rules.
- The React app (`packages/ui/web`) talks to the backend only through the `ReviewClient` interface.
- No circular imports.

If a change seems to need breaking a rule, stop and propose an ADR instead.

## Code conventions

- TypeScript `strict`, no `any`, explicit return types on exported functions.
- Names say what things are: `sendReview`, `viewedContentHash`, not `handle`, `data`, `tmp`.
- Small functions with one job. Comments explain why, not what.
- In core, expected failures are typed results, not thrown exceptions.
- Prettier formats everything; do not hand-format.
- Tests live in each package's `tests/` folder, never in `src/`, split by type: `unit/`, `integrated/`, `load/`. Fakes, fixtures and helpers go in `tests/support/`. Create a folder only when it has something in it.
- Test paths mirror `src/`: `src/domain/round.ts` is tested by `tests/unit/domain/round.test.ts`.
- Tests are named by behaviour: `it('sends the review and opens the next round')`.
- Core use cases are tested with in-memory fakes of the ports.

## Commands

```bash
pnpm install       # install dependencies
pnpm check         # format check, lint, typecheck, tests, architecture rules
pnpm format        # format all files
pnpm test          # run all tests
```

Run `pnpm check` before every commit. It must pass with zero warnings.

## Git

- Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`.
- Commit author: the repo owner with their GitHub noreply email. Never a personal email.
- Commits written with Claude end with a `Co-Authored-By: Claude` trailer.
- Every session ends with work committed and pushed. Unfinished work goes on a `wip/<topic>` branch.
- Update `docs/PROGRESS.md` at the end of each session.

## Never

- Commit secrets, `.env` files, personal data, or code or names from the owner's employer.
- Run git through a shell string; use `execFile` with an args array.
- Bind the server to anything other than `127.0.0.1`.
- Add a dependency to `core`.
- Change the reviewed project's git state, or store Pairview data inside the reviewed project.
