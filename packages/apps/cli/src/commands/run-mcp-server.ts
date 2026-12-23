import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFileSync } from 'node:fs';
import { openAgentSessions, openPageAddresses, openSettingsFile } from '../config-files.js';
import { createFindAgentPid } from '../mcp/find-agent-pid.js';
import { startMcpServer } from '../mcp/start-mcp-server.js';
import { listBrowserCommands } from '../page/open-in-browser.js';
import { createOpenReview } from '../page/open-review.js';
import { startPageProcess, type PageProcess } from '../page/start-page-process.js';
import { UserSettings } from '../user-settings.js';

// stdout carries the MCP messages, so nothing else may be printed to it.
export async function runMcpServer(configFolder: string, databasePath: string): Promise<void> {
  const version = readVersion();
  const transport = new StdioServerTransport();
  const userSettings = new UserSettings(openSettingsFile(configFolder));
  const sessionId = readSessionId(process.env.CLAUDE_CODE_SESSION_ID);
  const agentSessions = openAgentSessions(configFolder);
  const findAgentPid = createFindAgentPid(process.env.PAIRVIEW_AGENT_PID, (id) =>
    agentSessions.findAgentPid(id),
  );
  const didHooksRun = (agentPid: number): boolean => agentSessions.hasAgent(agentPid);
  const pageAddresses = openPageAddresses(configFolder);
  const browserCommands = listBrowserCommands(process.env.BROWSER, process.platform);
  const startPage = (reviewId: string): void => {
    startPageProcess(findOwnPageProcess(reviewId));
  };
  const openReview = createOpenReview({ pageAddresses, browserCommands, startPage });

  await startMcpServer({
    databasePath,
    version,
    transport,
    sessionId,
    findAgentPid,
    didHooksRun,
    userSettings,
    openReview,
  });
}

// The page runs from this same script, so it is always the same version as this server. It stops
// once the reviews it has shown have ended, since it was started for one.
function findOwnPageProcess(reviewId: string): PageProcess {
  const args = [process.argv[1] ?? '', '--for-review', reviewId];

  return { command: process.execPath, args };
}

// Claude Code gives the servers it starts the id of their session.
function readSessionId(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

// The build puts every script in dist, next to the package's package.json.
function readVersion(): string {
  const packageFile = new URL('../package.json', import.meta.url);
  const { version } = JSON.parse(readFileSync(packageFile, 'utf8')) as { version: string };

  return version;
}
