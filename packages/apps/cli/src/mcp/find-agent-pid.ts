import { readAgentPid } from '../hooks/hook-input.js';

export type FindAgentPid = (sessionId: string) => number | null;

// The plugin gives the pid of the agent that started it, which holds even when the server and the
// hooks get different session ids (claude --continue). A plugin older than that gives none, so the
// pid its hook recorded for the session is used.
export function createFindAgentPid(
  pluginAgentPid: string | undefined,
  findRecordedPid: FindAgentPid,
): FindAgentPid {
  const agentPid = readAgentPid(pluginAgentPid);

  return (sessionId) => agentPid ?? findRecordedPid(sessionId);
}
