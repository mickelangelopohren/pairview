# ADR-009: Installing the plugin installs Pairview

- Status: Accepted
- Date: 2026-12-24

## Context

People had to install two things: the `pairview` command, and the Claude Code plugin that runs it. Without the command the plugin did nothing, and the two could be different versions. ADR-007 planned to run the command through `npx -y pairview@<exact version>` instead.

Measured with Pairview 0.3.1, on Linux and Windows. Time is the median of one `pairview wait`, which runs after every turn:

|                                | npx                 | Lockfile in the plugin | Build copied into the plugin |
| ------------------------------ | ------------------- | ---------------------- | ---------------------------- |
| Linux                          | 290 ms              | 28 ms                  | 31 ms                        |
| Windows                        | 811 ms              | 46 ms                  | 46 ms                        |
| No network, already downloaded | works after 70 s    | works                  | works                        |
| Windows refuses `cmd.exe`      | fails, says nothing | works                  | works                        |

## Decision

- The plugin's folder has a `package.json` and a `package-lock.json` that name one package: `pairview`, at an exact version. When Claude Code installs or updates the plugin, it installs that package into the plugin's folder with npm.
- The plugin's version is the version of the Pairview it installs. A test checks it.
- The launcher runs that copy in its own process. When the copy is missing, it runs the `pairview` command, as before. When that is missing too, it says how to install Pairview.

## Options not taken

- **`npx`, as ADR-007 planned:** slow on every turn, and npm runs the package through `cmd.exe` on Windows, which ADR-008 rules out. `--prefer-offline` avoids the 70 seconds, but not the rest.
- **The build copied into the plugin:** needs no npm, but adds 4 MB of generated files to the repository with each release.

## Consequences

- Installing the plugin needs npm and the network. Using it needs neither.
- Without npm, Claude Code still adds the plugin, and says that its package was not installed.
- Claude Code does not do this for a plugin added from a local folder. There, the plugin runs the `pairview` command, which contributors link to their clone.
- A release takes two pull requests: the lockfile holds the checksum of the published package, so the plugin can only follow once npm has it.
- Someone who also installed the command can have two versions of Pairview, sharing one database.
