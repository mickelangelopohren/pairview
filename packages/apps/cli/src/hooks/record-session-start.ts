import { UserError } from '../user-error.js';
import type { AgentSessions } from './agent-sessions.js';
import { readAgentPid, readHookInput } from './hook-input.js';

export interface SessionStartHook {
  // What the hook gets on stdin.
  readonly hookText: string;
  // CLAUDE_PID, which Claude Code gives hooks only.
  readonly agentPidText: string | undefined;
}

// Claude Code's SessionStart hook runs on startup, resume and /clear, so every session id a Claude
// process has is recorded, the first one included. The PreToolUse hook covers a plugin loaded in the
// middle of a session, which had no SessionStart.
export function recordSessionStart(hook: SessionStartHook, agentSessions: AgentSessions): void {
  const { sessionId } = readHookInput(
    hook.hookText,
    'pairview session-start needs the SessionStart hook input on stdin.',
  );
  const agentPid = readAgentPid(hook.agentPidText);

  if (agentPid === null) {
    throw new UserError('pairview session-start needs CLAUDE_PID, which Claude Code gives hooks.');
  }

  agentSessions.removeEnded();
  agentSessions.record(sessionId, agentPid);
}
