# @pairview/cli

The local Pairview app. It wires the adapters into core's use cases and serves them as a JSON API. The web app is not built yet.

## Usage

```bash
pnpm start                              # from the repository root, builds and starts
pnpm start ~/projects --port 5000
```

- The folder is searched for git projects. The last one you chose is remembered; until then, it is the current folder.
- The port defaults to 4870.

The database and settings live in the user config folder: `~/.config/pairview` on Linux, `~/Library/Application Support/pairview` on macOS and `%APPDATA%\pairview` on Windows.

## Safety rules

- Listens on `127.0.0.1` only.
- Every `/api` call needs the session token, sent as `Authorization: Bearer <token>`. The token is in the printed URL, after `#`, so browsers never send it by themselves.
- Clients choose a project by an id the server issued, never by a path.

## Errors

Every error is `{ code, message, details? }`. Core's error codes are listed with their status in `src/server/use-case-errors.ts`.

## May depend on

`@pairview/core`, `@pairview/shared`, the adapters, `fastify`, `typebox` and Node built-ins.
