import { text as readStream } from 'node:stream/consumers';
import { openAgentSessions } from '../config-files.js';
import { recordSessionStart } from '../hooks/record-session-start.js';

// Claude Code's SessionStart hook runs this. It prints nothing, since Claude would read that output
// as part of the session.
export async function runSessionStart(configFolder: string): Promise<void> {
  const hookText = await readStream(process.stdin);
  const hook = { hookText, agentPidText: process.env.CLAUDE_PID };

  recordSessionStart(hook, openAgentSessions(configFolder));
}
