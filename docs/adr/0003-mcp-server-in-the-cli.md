# ADR-003: The MCP server is a command of the CLI, built with the MCP SDK

- Status: Accepted
- Date: 2026-12-09

## Context

v0.2 lets Claude Code read the reviews the user sends, through an MCP server. The spec planned it as its own package, `apps/mcp`.

The MCP server and the web app use the same SQLite file. Pairview refuses a database made by a newer version of itself, so the two must always run the same version. They also need the same config folder, which only the CLI knows how to find.

## Decision

- The MCP server is `pairview mcp`, a command of the CLI package. It speaks MCP over stdio.
- It uses the official `@modelcontextprotocol/sdk` and its `McpServer`, with Zod schemas for the tools' inputs. The SDK validates Zod schemas itself.
- The SDK and Zod are dependencies of the CLI package only. Core stays free of dependencies.
- The tools only read, and say so with the `readOnlyHint` annotation. Replying to and resolving comments is a later decision.

## Consequences

- One install gives both the web app and the MCP server, always at the same version.
- A folder named `mcp` is opened as `pairview ./mcp`.
- The CLI package grows: the SDK brings Express and Hono for its HTTP transport, which `pairview mcp` does not use.
- Nothing but MCP messages may be written to stdout while `pairview mcp` runs.
- The CLI had two validation libraries: TypeBox for the HTTP API, Zod for the MCP tools. Since 2026-12-19 the HTTP API uses Zod too, so there is one.
