# Contributing to Pairview

Thanks for your interest. Pairview is a small personal project, so issues and pull requests are welcome but may take a while to get a reply.

## Setup

Requirements: Node.js 24.15+ and pnpm 10 (`npm install -g pnpm@10` if you do not have it; Node 26 no longer bundles Corepack).

```bash
git clone https://github.com/mickelangelopohren/pairview.git
cd pairview
pnpm install
pnpm --filter @pairview/web exec playwright install --with-deps --only-shell chromium
pnpm check
```

The second line downloads the browser that the web app's tests run in. On Linux it asks for your password, to install the system libraries that the browser needs.

## Run your clone as the `pairview` command

This makes the command and the Claude Code plugin run your own code. Claude Code does not install Pairview for a plugin added from a local folder, so the plugin runs the linked command. Do not run `npm install` in `plugins/claude-code`: the plugin would then run that copy instead. Use pnpm 10 exactly: pnpm 12 removed `pnpm link --global`. If you have never used pnpm for global commands, run `pnpm setup` first and open a new terminal.

From the clone's folder:

```bash
pnpm build
cd packages/apps/cli
pnpm link --global
cd ../../..
claude plugin marketplace add ./
claude plugin install pairview@pairview
```

Run `pnpm build` again after each change, and start a new Claude Code session.

## Scripts

| Script            | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `pnpm check`      | Everything CI runs: format check, lint, typecheck, tests, architecture rules |
| `pnpm start`      | Build every package and start the local server                               |
| `pnpm format`     | Format all files with Prettier                                               |
| `pnpm lint`       | ESLint, zero warnings allowed                                                |
| `pnpm typecheck`  | TypeScript in every package                                                  |
| `pnpm test`       | Vitest in every package                                                      |
| `pnpm coverage`   | The tests, with a report of the code they do not reach                       |
| `pnpm deps:check` | dependency-cruiser architecture rules                                        |

## Folder map

```
packages/
  core/        domain model, use cases and ports (no I/O)
  shared/      API contract between the server and the web app
  adapters/    implementations of core ports (git, SQLite)
  ui/          React app and its ReviewClient implementations
  apps/        shells: CLI, MCP server, VS Code extension
docs/
  spec.md      what we are building
  adr/         architecture decision records
```

The architecture is explained in [ADR-001](docs/adr/0001-hexagonal-architecture.md).

## Workarounds

Test and CI settings that look odd, but each fixes a failure we measured. Check them before changing the test setup.

### Vitest losing the test frame

The web app's browser tests use `withTesterFrameFromDom` ([`tester-frame-from-dom.ts`](packages/ui/web/tests/support/helpers/tester-frame-from-dom.ts)) around the Playwright provider in its `vitest.config.ts`.

Without it, a test failed now and then with `Frame was detached` or `Cannot find "vitest-iframe" on the page`, at the first click, key press or drag of a test file. The cause is a Vitest bug, [vitest-dev/vitest#11876](https://github.com/vitest-dev/vitest/issues/11876) and [#11928](https://github.com/vitest-dev/vitest/issues/11928): the provider finds a test file's iframe by its name, which every such iframe shares. When one browser page runs several test files in a row, a busy machine can return the previous file's removed iframe, or none. The workaround takes the iframe from the page instead.

Measured with the bug forced (Playwright's handling of a removed iframe delayed by 1 s, 3 workers): without the workaround every run failed, about 100 tests each; with it none did. It costs about 3 s on the Windows runner and nothing measurable on Linux or macOS.

Remove it once Vitest fixes those issues: delete the file and use `playwright()` directly.

### Windows CI tests one package at a time

On the Windows runner, CI runs `pnpm -r test` with `--workspace-concurrency=1` ([`ci.yml`](.github/workflows/ci.yml)). Linux and macOS keep pnpm's default, up to four packages at once.

With four at once, the 4-core Windows runner was overloaded: each package starts its own test workers and git processes, the web app's tests also start Chromium, and starting a process there takes about 10 times as long as on Linux. CLI tests then passed their 5 s timeout now and then. It was not a SQLite lock, and Windows Defender was not what overloaded it (but see the next section).

Measured, whole test suite per run:

| Runner               | Four at once                                                    | One at a time           |
| -------------------- | --------------------------------------------------------------- | ----------------------- |
| Windows, 6 runs each | 1 run failed (2 in an earlier batch), 82 to 92 s, one run 134 s | none failed, 65 to 73 s |
| Linux, 3 runs each   | 35 to 42 s                                                      | 38 to 42 s              |
| macOS, 3 runs each   | 50 to 55 s                                                      | 78 to 95 s              |

### Windows CI stops Defender's real-time scan

On the Windows runner, CI turns off Windows Defender's real-time scan before the tests ([`ci.yml`](.github/workflows/ci.yml)). The runner is thrown away after each job, so nothing is left unprotected.

The scan checks every new file and process. The CLI tests create many of both (temp folders, SQLite files, `git` processes), so now and then all test workers slowed down for several seconds at once, while the CPU never paused. A test then passed its 5 s timeout, and deleting its temp folder failed with `EPERM`, because Defender still held a file open.

Measured on the Windows runner, CLI tests only, 24 runs each:

| Defender's real-time scan | Runs with a test over 2 s | Failed runs | Slowest test |
| ------------------------- | ------------------------- | ----------- | ------------ |
| On                        | 4                         | 1           | 14.8 s       |
| Off                       | 1                         | 0           | 2.7 s        |

The sample is small. If CLI tests time out on Windows again, measure with more runs before adding another workaround.

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`.
- Keep commits small and focused.
- `pnpm check` must pass before you open a pull request.
- Describe what changed and why; link the issue if there is one.

## Releasing

For the maintainer. A version tag starts the [release workflow](.github/workflows/release.yml), which runs the checks, publishes the package to npm and creates the GitHub release.

1. In a pull request, set the new `version` in `packages/apps/cli/package.json`, and merge it.
2. Tag that commit on `main` and push the tag:

   ```bash
   git switch main
   git pull
   git tag v0.2.3
   git push origin v0.2.3
   ```

3. Once npm has the new version, update the plugin in a second pull request. Set the version in `plugins/claude-code/.claude-plugin/plugin.json`, then pin it:

   ```bash
   cd plugins/claude-code
   npm install --package-lock-only --save-exact pairview@0.2.3
   ```

   People who have the plugin get the new Pairview, and any change to the plugin, only with this pull request. It cannot be part of the first one, because the lockfile holds the checksum of the published package ([ADR-009](docs/adr/0009-plugin-installs-pairview.md)).

The tag must match the package's version. If the workflow fails halfway, run it again: it skips a version that npm already has.

npm accepts the workflow as a trusted publisher, so no npm token is stored on GitHub.
