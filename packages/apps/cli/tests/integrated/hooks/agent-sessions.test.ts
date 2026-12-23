import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AgentSessions } from '../../../src/hooks/agent-sessions.js';
import { createTempFolder } from '../../support/helpers/test-project.js';
import { HAS_PERMISSION_BITS } from '../../support/helpers/platform.js';

const FIRST_SESSION = 'e9e90077-1fa9';
const CLEARED_SESSION = '1fa9014f-e9e9';
const AGENT_PID = 4242;
const ENDED_AGENT_PID = 4343;
const OTHER_AGENT_PID = 4444;

const OWNER_ONLY = 0o700;
const PERMISSION_BITS = 0o777;

function isRunningExcept(endedPid: number): (pid: number) => boolean {
  return (pid) => pid !== endedPid;
}

function openSessions(folder = join(createTempFolder(), 'agent-sessions')): AgentSessions {
  return new AgentSessions(folder, isRunningExcept(ENDED_AGENT_PID));
}

describe('AgentSessions', () => {
  it('finds the agent pid recorded for a session', () => {
    const sessions = openSessions();

    sessions.record(FIRST_SESSION, AGENT_PID);

    expect(sessions.findAgentPid(FIRST_SESSION)).toBe(AGENT_PID);
  });

  it('keeps the first session of an agent findable after the agent starts a new one', () => {
    const sessions = openSessions();
    sessions.record(FIRST_SESSION, AGENT_PID);

    sessions.record(CLEARED_SESSION, AGENT_PID);

    expect(sessions.findAgentPid(FIRST_SESSION)).toBe(AGENT_PID);
    expect(sessions.findAgentPid(CLEARED_SESSION)).toBe(AGENT_PID);
  });

  it('finds no pid for a session never recorded', () => {
    expect(openSessions().findAgentPid(FIRST_SESSION)).toBeNull();
  });

  it('finds no pid once the agent has exited', () => {
    const sessions = openSessions();

    sessions.record(FIRST_SESSION, ENDED_AGENT_PID);

    expect(sessions.findAgentPid(FIRST_SESSION)).toBeNull();
  });

  it('knows an agent by any session recorded for it', () => {
    const sessions = openSessions();
    sessions.record(FIRST_SESSION, AGENT_PID);

    expect(sessions.hasAgent(AGENT_PID)).toBe(true);
    expect(sessions.hasAgent(OTHER_AGENT_PID)).toBe(false);
  });

  it('knows no agent before any session was recorded', () => {
    expect(openSessions().hasAgent(AGENT_PID)).toBe(false);
  });

  it('reads no file outside its folder for a session id that is no safe file name', () => {
    const configFolder = createTempFolder();
    writeFileSync(join(configFolder, 'outside'), String(AGENT_PID));
    const sessions = openSessions(join(configFolder, 'agent-sessions'));

    expect(sessions.findAgentPid('../outside')).toBeNull();
  });

  it('refuses to record a session id that is no safe file name', () => {
    expect(() => {
      openSessions().record('../settings.json', AGENT_PID);
    }).toThrow('Unsafe session id');
  });

  it('removes the sessions of agents that have exited, and keeps the others', () => {
    const folder = join(createTempFolder(), 'agent-sessions');
    const sessions = openSessions(folder);
    sessions.record(FIRST_SESSION, ENDED_AGENT_PID);
    sessions.record(CLEARED_SESSION, AGENT_PID);

    sessions.removeEnded();

    expect(readdirSync(folder)).toEqual([CLEARED_SESSION]);
  });

  it('removes a session file that holds no pid', () => {
    const folder = join(createTempFolder(), 'agent-sessions');
    const sessions = openSessions(folder);
    sessions.record(FIRST_SESSION, AGENT_PID);
    writeFileSync(join(folder, FIRST_SESSION), 'not a pid');

    sessions.removeEnded();

    expect(readdirSync(folder)).toEqual([]);
  });

  it('keeps an empty session file, which another session is about to fill', () => {
    const folder = join(createTempFolder(), 'agent-sessions');
    const sessions = openSessions(folder);
    sessions.record(CLEARED_SESSION, ENDED_AGENT_PID);
    writeFileSync(join(folder, FIRST_SESSION), '');

    sessions.removeEnded();

    expect(readdirSync(folder)).toEqual([FIRST_SESSION]);
  });

  it('removes nothing before any session was recorded', () => {
    expect(() => {
      openSessions().removeEnded();
    }).not.toThrow();
  });

  it.runIf(HAS_PERMISSION_BITS)('keeps its folder readable only by the user', () => {
    const folder = join(createTempFolder(), 'agent-sessions');

    openSessions(folder).record(FIRST_SESSION, AGENT_PID);

    expect(statSync(folder).mode & PERMISSION_BITS).toBe(OWNER_ONLY);
  });
});
