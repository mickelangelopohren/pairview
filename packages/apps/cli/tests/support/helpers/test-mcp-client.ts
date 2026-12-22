import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { onTestFinished } from 'vitest';
import type { OpenReview } from '../../../src/page/open-review.js';
import { startMcpServer } from '../../../src/mcp/start-mcp-server.js';
import { SettingsFile } from '../../../src/settings-file.js';
import { UserSettings } from '../../../src/user-settings.js';
import { createTempFolder } from './test-project.js';

export const TEST_VERSION = '1.2.3';
export const TEST_SESSION_ID = 'session-1';

const NO_PAGE_RUNNING: OpenReview = () => Promise.resolve({ outcome: 'no-page' });
const NO_AGENT_PID = (): null => null;
const HOOKS_RAN = (): boolean => true;

export interface McpClientOptions {
  readonly sessionId?: string | null;
  readonly findAgentPid?: (sessionId: string) => number | null;
  readonly didHooksRun?: (agentPid: number) => boolean;
  readonly settingsPath?: string;
  readonly openReview?: OpenReview;
}

export interface ToolAnswer {
  readonly text: string;
  readonly isError: boolean;
}

// An MCP client connected, in memory, to a server on the given database, started by a session.
export async function connectMcpClient(
  databasePath: string,
  options: McpClientOptions = {},
): Promise<Client> {
  const {
    sessionId = TEST_SESSION_ID,
    findAgentPid = NO_AGENT_PID,
    didHooksRun = HOOKS_RAN,
    settingsPath = `${createTempFolder()}/settings.json`,
    openReview = NO_PAGE_RUNNING,
  } = options;
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = await startMcpServer({
    databasePath,
    version: TEST_VERSION,
    transport: serverSide,
    sessionId,
    findAgentPid,
    didHooksRun,
    userSettings: new UserSettings(new SettingsFile(settingsPath)),
    openReview,
  });
  const client = new Client({ name: 'test-agent', version: '0.0.0' });
  await client.connect(clientSide);

  onTestFinished(async () => {
    await client.close();
    await server.close();
  });

  return client;
}

export async function callTool(
  client: Client,
  name: string,
  args: Readonly<Record<string, unknown>>,
): Promise<ToolAnswer> {
  const result = await client.callTool({ name, arguments: { ...args } });
  const [first] = result.content as readonly { readonly text?: string }[];

  return { text: first?.text ?? '', isError: result.isError === true };
}
