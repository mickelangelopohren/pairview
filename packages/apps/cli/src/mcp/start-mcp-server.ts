import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { createExportForAgent, createListReviews } from '@pairview/core';
import { GitCli } from '@pairview/git-cli';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { registerReviewTools } from './review-tools.js';

export interface McpServerOptions {
  readonly databasePath: string;
  readonly version: string;
  readonly transport: Transport;
}

export interface RunningMcpServer {
  close(): Promise<void>;
}

// Shares the database with the web app, which may be running at the same time.
export async function startMcpServer(options: McpServerOptions): Promise<RunningMcpServer> {
  const { databasePath, version, transport } = options;
  const storage = new SqliteStorage(databasePath);
  const git = new GitCli();
  const server = new McpServer({ name: 'pairview', version });

  registerReviewTools(server, {
    findRepoRoot: (folder) => git.findRepoRoot(folder),
    listReviews: createListReviews({ reviews: storage.reviews }),
    exportForAgent: createExportForAgent({ reviews: storage.reviews }),
  });
  server.server.onclose = () => {
    storage.close();
  };
  await server.connect(transport);

  return { close: () => server.close() };
}
