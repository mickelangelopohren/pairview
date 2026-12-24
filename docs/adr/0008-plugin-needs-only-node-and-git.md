# ADR-008: The Claude Code plugin needs only node and git

- Status: Accepted
- Date: 2026-12-21

## Context

A computer can refuse to run a program the plugin depends on. On a Windows computer that refuses Git Bash, reviews never reached Claude, and nothing told the user why.

The plugin's hooks were shell commands (`pairview wait`), and on Windows Claude Code runs those through Git Bash whenever it is installed. The MCP server needed no Git Bash, but npm installs `pairview` as a `.cmd` file on Windows, which Claude Code runs through `cmd.exe`.

Tested end to end on Windows, with each program refused:

| Refused   | Shell commands                             | Everything started with node |
| --------- | ------------------------------------------ | ---------------------------- |
| Git Bash  | the review is lost, and nothing reports it | works                        |
| `cmd.exe` | the MCP server does not start              | works                        |
| both      | the MCP server does not start              | works                        |

## Decision

- The plugin needs only node and git, without which Pairview cannot work at all. Its hooks and its MCP server start `node` directly, with `args`, which Claude Code runs without a shell.
- What node runs is a launcher in the plugin, `launcher/run-pairview.mjs`. On Windows it reads which script the installed `.cmd` file starts, and runs that script in its own process. It knows the files npm, pnpm and yarn write, and bun's `.exe`. For any other it falls back to `cmd.exe`. On Linux and macOS it runs the `pairview` command.
- The launcher is plain JavaScript, because Claude Code installs the plugin's folder as it is, with no build step. The CLI package holds its tests and checks its types, so that users get only the files the plugin needs.

## Options not taken

- **Hooks with `"shell": "powershell"`:** they fail on Linux, which has no PowerShell.
- **`pairview` with `args`, and no launcher:** it works today, but through `cmd.exe`, and Claude Code's documentation says it cannot run `.cmd` files this way.
- **The launcher in TypeScript, built into the plugin:** it adds a build step and a generated file to the repository.

## Consequences

- The plugin needs Claude Code 2.1.139 or newer, the first version whose hooks take `args`.
- An installer that changes its `.cmd` file makes Pairview need `cmd.exe` again, until the launcher learns the new form.
- Pairview now comes with the plugin ([ADR-009](0009-plugin-installs-pairview.md)). The launcher looks for an installed `pairview` command only when that copy is missing.
