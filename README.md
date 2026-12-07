# Pairview

A local, GitHub-style review tool for AI-assisted code.

Review your agent's changes in **rounds**: leave inline comments, send the review, and the next round shows only what changed since the last one (or the full branch diff, with one toggle).

> **Status:** early design. Nothing to install yet. See the [spec](docs/spec.md) and the [progress log](docs/PROGRESS.md).

## Planned features (v0.1)

- Pick a local repo and compare two branches
- File tree with A / M / D status and a viewed counter
- Per-file diff or full file view
- "Viewed" checkbox that resets when the file changes
- Inline comments on any diff line
- Review rounds: "since last round" or "full branch" view
- Copy open comments in a format AI agents can read
- Dark / light UI and a separate code theme

Later: a Claude Code plugin (MCP server) and a VS Code extension, both on the same core.

## Similar projects

Pairview is built around one personal review workflow. If it doesn't fit yours, these are great alternatives:

| Project                                                                                 | Type                     | Highlights                                                                |
| --------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------- |
| [difit](https://github.com/azu/difit)                                                   | CLI + web                | GitHub-style viewer for local diffs; copy comments as AI prompts; PR mode |
| [diffx](https://github.com/wong2/diffx)                                                 | CLI + web + agent skills | Agents reply to and resolve comments through an API                       |
| [diffity](https://github.com/nilbuild/diffity)                                          | CLI + agent skills       | Slash commands; the agent can leave its own comments                      |
| [linemark](https://github.com/gdaybrice/linemark)                                       | Claude Code command      | Opens a browser review from Claude Code, round after round                |
| [VS Code agent review](https://code.visualstudio.com/docs/agents/run/review-code-edits) | Built into VS Code       | Inline feedback on agent edits, sent back to the agent                    |

## Acknowledgments

Built with the help of Claude (Anthropic).
