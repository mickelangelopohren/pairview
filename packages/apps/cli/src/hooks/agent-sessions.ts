import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSafeSessionId } from './hook-input.js';

const OWNER_ONLY_FOLDER = 0o700;

// Which agent process runs each session, one file per session id. The MCP server keeps the session
// id it was started with, even after the agent gives the session a new one (Claude Code's /clear),
// so it looks up the agent's pid here: the pid does not change.
export class AgentSessions {
  constructor(
    private readonly folder: string,
    private readonly isRunning: (pid: number) => boolean,
  ) {}

  record(sessionId: string, agentPid: number): void {
    mkdirSync(this.folder, { recursive: true, mode: OWNER_ONLY_FOLDER });
    writeFileSync(this.findPath(sessionId), String(agentPid));
  }

  // A resumed session keeps its id, so its file can name an agent that has exited.
  findAgentPid(sessionId: string): number | null {
    if (!isSafeSessionId(sessionId)) return null;

    const agentPid = this.readPid(join(this.folder, sessionId));

    return agentPid !== null && this.isRunning(agentPid) ? agentPid : null;
  }

  // Only the plugin's hooks record sessions, so a recorded agent has its hooks running.
  hasAgent(agentPid: number): boolean {
    return this.listSessionIds().some((sessionId) => this.findAgentPid(sessionId) === agentPid);
  }

  // A session whose agent has exited can never be looked up again.
  removeEnded(): void {
    for (const sessionId of this.listSessionIds()) {
      const hasEnded = this.findAgentPid(sessionId) === null;

      if (hasEnded) rmSync(join(this.folder, sessionId), { force: true });
    }
  }

  private findPath(sessionId: string): string {
    if (!isSafeSessionId(sessionId)) throw new Error(`Unsafe session id: ${sessionId}`);

    return join(this.folder, sessionId);
  }

  private readPid(path: string): number | null {
    try {
      const pid = Number(readFileSync(path, 'utf8'));

      return Number.isInteger(pid) && pid > 0 ? pid : null;
    } catch {
      return null;
    }
  }

  private listSessionIds(): readonly string[] {
    try {
      return readdirSync(this.folder);
    } catch {
      return [];
    }
  }
}
