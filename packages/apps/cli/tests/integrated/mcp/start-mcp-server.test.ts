import { describe, expect, it } from 'vitest';
import { connectMcpClient, TEST_VERSION } from '../../support/helpers/test-mcp-client.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

describe('startMcpServer', () => {
  it('introduces itself as Pairview, with its version', async () => {
    const client = await connectMcpClient(`${createTempFolder()}/pairview.db`);

    expect(client.getServerVersion()).toMatchObject({ name: 'pairview', version: TEST_VERSION });
  });

  it('offers tools that read reviews, and tools that start and end a review session', async () => {
    const client = await connectMcpClient(`${createTempFolder()}/pairview.db`);

    const { tools } = await client.listTools();

    expect(tools.map(({ name, annotations }) => [name, annotations?.readOnlyHint])).toEqual([
      ['list_reviews', true],
      ['read_round', true],
      ['start_review', false],
      ['end_review', false],
    ]);
  });
});
