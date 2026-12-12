# ADR-005: Review sessions are agent-neutral; each agent gets an adapter

- Status: Accepted
- Date: 2026-12-12

## Context

v0.2 lets an agent session listen to a review: each round the user sends reaches that session, which fixes the comments. The spikes built this for Claude Code, with its Stop hook, its session id, its process id and a plugin.

The first version of the listening state named Claude in core and in storage: a `claudePid` field, a `recordClaudePid` use case and a `claude_pid` column. Pairview's architecture (ADR-001) keeps core free of any one tool, and its MCP server already works with any agent that speaks MCP. Other agents, such as Cursor, Codex or Copilot, could use review sessions too, if core does not assume Claude.

## Decision

- Core and storage know only an **agent session**: a session id, and the id of the agent's process (`agentPid`) when it is known. Either one identifies the session, since some agents change the session id while the process goes on.
- Starting, stopping, taking over and delivering each round once are core use cases, shared by every agent.
- **How an agent is woken is the adapter's job.** Each agent gets its own, outside core:
  - Claude Code, the first: a Stop hook runs `pairview wait`, and a plugin ships the hook, `pairview mcp` and the commands.
  - An agent without hooks could wait through an MCP tool that returns the next round, or the user could hand it the round.
- Names, texts and fields in core, storage and the HTTP API do not name an agent. Agent names belong in the adapter for that agent.

## Consequences

- The listening state is renamed: `agentPid`, `recordAgentPid`, and the `agent_pid` column, before the column ships.
- The Claude Code adapter (`pairview wait`, the plugin) lives in the CLI and the plugin; its texts can name Claude Code.
- A second agent needs only a new adapter, plus tests that it delivers each round once, as Claude Code's does.
- Only Claude Code is tested. Whether another agent can be woken without the user is not known until its adapter is tried.
