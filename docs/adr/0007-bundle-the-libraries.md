# ADR-007: The pairview package bundles its libraries

- Status: Accepted
- Date: 2026-12-19

## Context

The plugin will run the command through `npx -y pairview@<exact version>`, so that someone who finds it in the Claude directory needs no install step. Until now only the workspace packages were bundled, and npm installed the libraries, so that a library's security fix reached users without a new Pairview release.

Measured on 0.2.0, with every library bundled: 1 package instead of 141, 6.4 MB on disk instead of 53 MB, and 0.075 s to start instead of 0.15 s. The first `npx` run took about 0.6 s instead of 2.8 to 7.3 s. The plugin runs `pairview wait` after every agent turn, so the start time adds up. This build, against the published 0.2.3: 62 ms to start instead of 140 ms.

## Decision

- Vite bundles everything the command imports into `dist`: the workspace packages and the npm libraries. `dist/main.js` loads each command's code only when that command runs, so the hooks Claude Code runs after every turn skip the servers.
- The CLI package lists its libraries in `devDependencies`. It has no `dependencies`, and a test checks that the bundle imports only Node built-ins.
- The license texts of the bundled libraries ship in `dist/third-party-licenses.md`, as the web app's do.

## Consequences

- A library's security fix reaches users only with a new Pairview release. Dependabot alerts on the repository say when one is needed.
- `npm audit` in a user's project no longer sees Pairview's libraries.
- A library that needs files of its own at run time, beside its code, would break once bundled. None does today; the bundled command was checked from a packed install.
