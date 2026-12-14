import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AgentSessions } from '../../../src/hooks/agent-sessions.js';
import {
  recordSessionStart,
  type SessionStartHook,
} from '../../../src/hooks/record-session-start.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const SESSION_ID = 'e9e90077-1fa9';
const OLD_SESSION_ID = '0ld5e551-0n1d';
const AGENT_PID = 4242;
const ENDED_AGENT_PID = 4343;

function openSessions(): AgentSessions {
  const isRunning = (pid: number): boolean => pid !== ENDED_AGENT_PID;

  return new AgentSessions(join(createTempFolder(), 'agent-sessions'), isRunning);
}

function hookFor(sessionId: string, agentPidText: string | undefined): SessionStartHook {
  return { hookText: JSON.stringify({ session_id: sessionId, source: 'startup' }), agentPidText };
}

describe('recordSessionStart', () => {
  it('records the Claude process of the session that started', () => {
    const sessions = openSessions();

    recordSessionStart(hookFor(SESSION_ID, String(AGENT_PID)), sessions);

    expect(sessions.findAgentPid(SESSION_ID)).toBe(AGENT_PID);
  });

  it('removes the sessions of Claude processes that have exited', () => {
    const sessions = openSessions();
    sessions.record(OLD_SESSION_ID, ENDED_AGENT_PID);

    recordSessionStart(hookFor(SESSION_ID, String(AGENT_PID)), sessions);

    expect(sessions.findAgentPid(OLD_SESSION_ID)).toBeNull();
  });

  it('refuses input without a usable session id', () => {
    const hook = { hookText: '{}', agentPidText: String(AGENT_PID) };

    expect(() => {
      recordSessionStart(hook, openSessions());
    }).toThrow('needs the SessionStart hook input');
  });

  it.each([undefined, '', '0', 'abc'])('refuses to run without CLAUDE_PID: %s', (agentPidText) => {
    const sessions = openSessions();

    expect(() => {
      recordSessionStart(hookFor(SESSION_ID, agentPidText), sessions);
    }).toThrow('needs CLAUDE_PID');
    expect(sessions.findAgentPid(SESSION_ID)).toBeNull();
  });
});
