import { describe, expect, it } from 'vitest';
import { createFindAgentPid } from '../../../src/mcp/find-agent-pid.js';

const SESSION_ID = 'session-1';
const PLUGIN_AGENT_PID = 4242;
const RECORDED_PID = 4343;

const findRecordedPid = (sessionId: string): number | null =>
  sessionId === SESSION_ID ? RECORDED_PID : null;

describe('createFindAgentPid', () => {
  // As with claude --continue, where the hooks record another session id than the server's.
  it('finds the agent the plugin names, for a session id no hook recorded', () => {
    const findAgentPid = createFindAgentPid(String(PLUGIN_AGENT_PID), findRecordedPid);

    expect(findAgentPid('never-recorded')).toBe(PLUGIN_AGENT_PID);
  });

  it.each([undefined, '', 'abc'])(
    'finds the pid recorded for the session when the plugin names no agent: %s',
    (pluginAgentPid) => {
      const findAgentPid = createFindAgentPid(pluginAgentPid, findRecordedPid);

      expect(findAgentPid(SESSION_ID)).toBe(RECORDED_PID);
    },
  );
});
