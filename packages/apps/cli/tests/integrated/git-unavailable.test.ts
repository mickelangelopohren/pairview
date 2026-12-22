import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { TestApp } from '../support/helpers/test-app.js';
import { callTool, connectMcpClient } from '../support/helpers/test-mcp-client.js';
import { createTempFolder } from '../support/helpers/test-project.js';

const EXPLANATION = 'Pairview needs git, but could not find it. Install git, then restart Pairview';

describe('without git', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await TestApp.start();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('PATH', createTempFolder());
    onTestFinished(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });
  });

  it.each(['start_review', 'list_reviews'])('%s tells the agent why it failed', async (tool) => {
    const client = await connectMcpClient(app.databasePath);

    const answer = await callTool(client, tool, { folder: app.project.path });

    expect(answer.isError).toBe(true);
    expect(answer.text).toContain(EXPLANATION);
  });

  it('the page tells the user why it failed', async () => {
    const response = await app.call('GET', '/projects');

    expect(response).toMatchObject({
      status: 503,
      body: { code: 'git-unavailable', message: expect.stringContaining(EXPLANATION) as string },
    });
  });
});
