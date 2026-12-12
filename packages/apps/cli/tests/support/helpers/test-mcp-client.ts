import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { onTestFinished } from 'vitest';
import { startMcpServer } from '../../../src/mcp/start-mcp-server.js';

export const TEST_VERSION = '1.2.3';

export interface ToolAnswer {
  readonly text: string;
  readonly isError: boolean;
}

// An MCP client connected, in memory, to a server on the given database.
export async function connectMcpClient(databasePath: string): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = await startMcpServer({
    databasePath,
    version: TEST_VERSION,
    transport: serverSide,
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
