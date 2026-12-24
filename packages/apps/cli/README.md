# Pairview

A local, GitHub-style review tool for AI-assisted code. Review your agent's changes in **rounds**: leave inline comments, send the review, and the next round shows only what changed since the last one.

Everything stays on your computer. Pairview only reads git, and keeps your reviews outside the project.

## Install

You need Git and [Node.js](https://nodejs.org) 24.15 or newer. Tested on Linux, WSL and Windows. On macOS, only the automated tests run.

With Claude Code, add the plugin, then start a new session. It installs Pairview too, with npm:

```bash
claude plugin marketplace add mickelangelopohren/pairview
claude plugin install pairview@pairview
```

Without it, install the command:

```bash
npm install -g pairview
```

## Use

With Claude Code, run `/pairview:start-review` in a session opened in your project. Comment on the lines you want changed and send the review: Claude receives it and fixes the comments.

Without an agent plugin:

```bash
pairview ~/projects --port 5000
```

- The folder is searched for git projects. The last one you chose is remembered; until then, it is the current folder.
- The page opens in your browser. With `--no-open`, Pairview only prints its address.
- The port defaults to 4870.
- After sending a review, use **Copy for agent** and paste it to your agent.

The database and settings live in the user config folder: `~/.config/pairview` on Linux, `~/Library/Application Support/pairview` on macOS and `%APPDATA%\pairview` on Windows.

See the [full README](https://github.com/mickelangelopohren/pairview#readme) for more.

## Safety rules

- Listens on `127.0.0.1` only.
- Every `/api` call needs the session token, sent as `Authorization: Bearer <token>`. The token is in the printed URL, after `#`, so browsers never send it by themselves.
- While the page runs, its address and token are in a file in the `pages` folder of the config folder, so other Pairview processes can find it. Only you can read the file, and the page removes it when it stops.
- The web app's Content Security Policy allows only Pairview's own scripts, since the page shows code under review.
- Clients choose a project by an id the server issued, never by a path.

## For contributors

This package is the local Pairview app. It wires the adapters into core's use cases and serves them as a JSON API, together with the web app. `web/` holds the page that starts the web app.

- **Build:** Vite bundles the command, the workspace packages and the npm libraries into `dist`, and the web app into `dist/web`. npm installs nothing else, so libraries go in `devDependencies`, never `dependencies`. `dist/main.js` loads each command's code only when that command runs. Tests check that the bundle imports only Node built-ins, and that the hooks load neither server ([ADR-007](https://github.com/mickelangelopohren/pairview/blob/main/docs/adr/0007-bundle-the-libraries.md)).
- **Run:** `pnpm start`, from the repository root, builds and starts it.
- **Errors:** every error is `{ code, message, details? }`. Core's error codes are listed with their status in `src/server/use-case-errors.ts`.
- **May depend on:** `@pairview/core`, `@pairview/shared`, the adapters, the `ui` packages, the libraries in `devDependencies` and Node built-ins.
