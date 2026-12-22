import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import {
  createEndListenedReview,
  createExportForAgent,
  createListReviews,
  createStartReviewSession,
  type Listener,
} from '@pairview/core';
import { GitCli } from '@pairview/git-cli';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { randomUUID } from 'node:crypto';
import type { OpenReview } from '../page/open-review.js';
import type { UserSettings } from '../user-settings.js';
import { registerReviewTools } from './review-tools.js';
import { registerSessionTools } from './session-tools.js';

export interface McpServerOptions {
  readonly databasePath: string;
  readonly version: string;
  readonly transport: Transport;
  // Null when the agent did not say which session started the server.
  readonly sessionId: string | null;
  // Null when the agent's process is not known for the session.
  readonly findAgentPid: (sessionId: string) => number | null;
  readonly didHooksRun: (agentPid: number) => boolean;
  readonly userSettings: UserSettings;
  readonly openReview: OpenReview;
}

export interface RunningMcpServer {
  close(): Promise<void>;
}

// Shares the database with the web app, which may be running at the same time.
export async function startMcpServer(options: McpServerOptions): Promise<RunningMcpServer> {
  const { databasePath, version, transport, sessionId, findAgentPid, didHooksRun } = options;
  const { userSettings, openReview } = options;
  const storage = new SqliteStorage(databasePath);
  const git = new GitCli();
  const server = new McpServer({ name: 'pairview', version });
  const findRepoRoot = (folder: string) => git.findRepoRoot(folder);
  const { reviews, snapshots, listenings } = storage;
  const clock = { now: () => new Date() };
  const ids = { generate: () => randomUUID() };

  registerReviewTools(server, {
    findRepoRoot,
    listReviews: createListReviews({ reviews }),
    exportForAgent: createExportForAgent({ reviews }),
  });
  registerSessionTools(server, {
    findListener: createFindListener(sessionId, findAgentPid),
    didHooksRun,
    findRepoRoot,
    startReviewSession: createStartReviewSession({
      git,
      reviews,
      snapshots,
      listenings,
      clock,
      ids,
    }),
    endListenedReview: createEndListenedReview({ reviews, listenings, clock }),
    asksBeforeEndingWithUnsentComments: () => userSettings.read().askBeforeEndingWithUnsentComments,
    openReview,
  });
  server.server.onclose = () => {
    storage.close();
  };
  await server.connect(transport);

  return { close: () => server.close() };
}

// The server is not told its agent's pid, and the agent's hook may record it only after the server
// has started, so it is looked up at each call.
function createFindListener(
  sessionId: string | null,
  findAgentPid: (sessionId: string) => number | null,
): () => Listener | null {
  return () => {
    if (sessionId === null) return null;

    return { sessionId, agentPid: findAgentPid(sessionId) };
  };
}
