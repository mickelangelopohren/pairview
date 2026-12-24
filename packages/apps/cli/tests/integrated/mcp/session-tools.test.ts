import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { SqliteStorage } from '@pairview/storage-sqlite';
import { writeFileSync } from 'node:fs';
import { describe, expect, it, onTestFinished } from 'vitest';
import type { OpenReview } from '../../../src/page/open-review.js';
import { TestApp } from '../../support/helpers/test-app.js';
import {
  callTool,
  connectMcpClient,
  TEST_SESSION_ID,
  type McpClientOptions,
} from '../../support/helpers/test-mcp-client.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

const SESSION = Object.freeze({ sessionId: TEST_SESSION_ID, agentPid: null });
const AGENT_PID = 4242;
const CLEARED_SESSION = Object.freeze({ sessionId: 'session-after-clear', agentPid: AGENT_PID });

// The branches the web app's test reviews compare.
const WEB_BRANCHES = Object.freeze({ baseRef: 'main', headRef: 'feature' });

const ASKS_TO_END = 'Ask the user whether to end it anyway';

// Pairview takes the default branch from the remote, so the project gets an origin/main.
async function startWithClient(
  options: McpClientOptions = {},
): Promise<{ app: TestApp; client: Client }> {
  const app = await TestApp.start();
  app.project.git('update-ref', 'refs/remotes/origin/main', 'main');
  const client = await connectMcpClient(app.databasePath, options);

  return { app, client };
}

function openStorage(app: TestApp): SqliteStorage {
  const storage = new SqliteStorage(app.databasePath);
  onTestFinished(() => {
    storage.close();
  });

  return storage;
}

async function startReview(
  app: TestApp,
  client: Client,
  branches: Readonly<Record<string, string>> = {},
): Promise<string> {
  const { text, isError } = await callTool(client, 'start_review', {
    folder: app.project.path,
    ...branches,
  });

  expect(isError).toBe(false);

  return text;
}

async function findListenedReviewId(app: TestApp): Promise<string | null> {
  const listening = await openStorage(app).listenings.findActive(SESSION);

  return listening?.reviewId ?? null;
}

async function findReviewStatus(app: TestApp, reviewId: string): Promise<string | undefined> {
  const review = await openStorage(app).reviews.findById(reviewId);

  return review?.status;
}

function turnOffAskingAboutUnsentComments(): string {
  const settingsPath = `${createTempFolder()}/settings.json`;
  writeFileSync(settingsPath, JSON.stringify({ askBeforeEndingWithUnsentComments: false }));

  return settingsPath;
}

describe('start_review', () => {
  it('makes the session listen to a review of the current branch and the default one', async () => {
    const { app, client } = await startWithClient();

    const text = await startReview(app, client);

    expect(text).toContain(`reviews of ${app.project.path}, comparing origin/main with feature`);
    expect(text).toContain('/pairview:end-review');
    expect(await findListenedReviewId(app)).not.toBeNull();
  });

  it('opens the started review in the browser', async () => {
    const openedReviewIds: string[] = [];
    const openReview: OpenReview = (reviewId) => {
      openedReviewIds.push(reviewId);

      return Promise.resolve({ outcome: 'opened' });
    };
    const { app, client } = await startWithClient({ openReview });

    const text = await startReview(app, client);

    expect(openedReviewIds).toEqual([await findListenedReviewId(app)]);
    expect(text).toContain('Pairview opened the review in the browser.');
  });

  it('gives the review link when no browser opens it', async () => {
    const link = 'http://127.0.0.1:4870/#token=secret&review=review-1';
    const openReview: OpenReview = () => Promise.resolve({ outcome: 'no-browser', link });
    const { app, client } = await startWithClient({ openReview });

    const text = await startReview(app, client);

    expect(text).toContain(`open this link to write the review: ${link}`);
  });

  it('asks the user to run Pairview when its page could not start', async () => {
    const { app, client } = await startWithClient();

    const text = await startReview(app, client);

    expect(text).toContain('Pairview could not start its page.');
    expect(text).toContain('run npx pairview in a terminal');
  });

  it('warns that sent reviews will not arrive when the hooks did not run', async () => {
    const { app, client } = await startWithClient({
      findAgentPid: () => AGENT_PID,
      didHooksRun: () => false,
    });

    const text = await startReview(app, client);

    expect(text).toContain("Pairview's hooks did not run in this session");
    expect(text).toContain("Hooks may be turned off in Claude Code's settings.");
    expect(text).toContain('"review sent": then call list_reviews and read_round.');
  });

  // As with an older plugin, which leaves it to its hooks to tell the agent's pid.
  it('gives the same warning when the agent is not known', async () => {
    const { app, client } = await startWithClient({ findAgentPid: () => null });

    const text = await startReview(app, client);

    expect(text).toContain("Pairview's hooks did not run in this session");
  });

  it('gives no warning when the hooks ran', async () => {
    const didHooksRun = (agentPid: number): boolean => agentPid === AGENT_PID;
    const { app, client } = await startWithClient({ findAgentPid: () => AGENT_PID, didHooksRun });

    const text = await startReview(app, client);

    expect(text).not.toContain('Warning');
  });

  it('continues the review open in the web app, without replaying its sent rounds', async () => {
    const { app, client } = await startWithClient();
    const loaded = await app.openReview();
    await app.comment(loaded, 'Rename 2 to two');
    await app.send(loaded);

    await startReview(app, client, WEB_BRANCHES);

    const listening = await openStorage(app).listenings.findActive(SESSION);
    expect(listening).toMatchObject({
      reviewId: loaded.review.id,
      deliveredRoundIds: [loaded.review.openRound.id],
    });
  });

  it('compares the branches it is given', async () => {
    const { app, client } = await startWithClient();

    const text = await startReview(app, client, { baseRef: 'feature', headRef: 'main' });

    expect(text).toContain('comparing feature with main');
  });

  it('says when a branch does not exist', async () => {
    const { app, client } = await startWithClient();

    const answer = await callTool(client, 'start_review', {
      folder: app.project.path,
      headRef: 'missing',
    });

    expect(answer).toEqual({
      text: 'The project has no branch or commit named as headRef.',
      isError: true,
    });
  });

  it('says when the folder is not inside a git project', async () => {
    const { client } = await startWithClient();
    const folder = createTempFolder();

    expect(await callTool(client, 'start_review', { folder })).toEqual({
      text: `${folder} is not inside a git project.`,
      isError: true,
    });
  });

  it('asks for an absolute path', async () => {
    const { client } = await startWithClient();

    expect(await callTool(client, 'start_review', { folder: 'src' })).toEqual({
      text: 'Give an absolute path, not "src".',
      isError: true,
    });
  });

  it('refuses to start when the agent gave no session id', async () => {
    const { app, client } = await startWithClient({ sessionId: null });

    const answer = await callTool(client, 'start_review', { folder: app.project.path });

    expect(answer).toMatchObject({ isError: true });
    expect(answer.text).toContain('cannot tell which agent session this is');
    expect(await findListenedReviewId(app)).toBeNull();
  });

  // Claude Code's /clear gives the session a new id, but the server keeps the one it started with.
  it('records the agent of the session, so the review still reaches it under a new session id', async () => {
    const findAgentPid = (sessionId: string): number | null =>
      sessionId === TEST_SESSION_ID ? AGENT_PID : null;
    const { app, client } = await startWithClient({ findAgentPid });

    await startReview(app, client);

    const listening = await openStorage(app).listenings.findActive(CLEARED_SESSION);
    expect(listening?.reviewId).toBe(await findListenedReviewId(app));
  });

  it('looks up the agent when the review starts, since it may be recorded after the server started', async () => {
    let recordedAgentPid: number | null = null;
    const { app, client } = await startWithClient({ findAgentPid: () => recordedAgentPid });
    recordedAgentPid = AGENT_PID;

    await startReview(app, client);

    const listening = await openStorage(app).listenings.findActive(SESSION);
    expect(listening?.agentPid).toBe(AGENT_PID);
  });
});

describe('end_review', () => {
  it('ends the review the session listens to', async () => {
    const { app, client } = await startWithClient();
    await startReview(app, client);
    const reviewId = (await findListenedReviewId(app)) ?? '';

    const answer = await callTool(client, 'end_review', {});

    expect(answer).toMatchObject({ isError: false });
    expect(answer.text).toContain('The review has ended.');
    expect(await findReviewStatus(app, reviewId)).toBe('ended');
    expect(await findListenedReviewId(app)).toBeNull();
  });

  it('says when the session listens to no review', async () => {
    const { client } = await startWithClient();

    const answer = await callTool(client, 'end_review', {});

    expect(answer).toMatchObject({ isError: true });
    expect(answer.text).toContain('nothing to end');
  });

  it('asks the agent to check with the user before ending with unsent comments', async () => {
    const { app, client } = await startWithClient();
    await app.comment(await app.openReview(), 'Not sent yet');
    await startReview(app, client, WEB_BRANCHES);

    const answer = await callTool(client, 'end_review', {});

    expect(answer).toMatchObject({ isError: true });
    expect(answer.text).toContain(ASKS_TO_END);
    expect(await findListenedReviewId(app)).not.toBeNull();
  });

  it('ends a review with unsent comments once the user confirmed', async () => {
    const { app, client } = await startWithClient();
    await app.comment(await app.openReview(), 'Not sent yet');
    await startReview(app, client, WEB_BRANCHES);

    const answer = await callTool(client, 'end_review', { endAnyway: true });

    expect(answer).toMatchObject({ isError: false });
  });

  it('ends a review with unsent comments without asking, when the user turned that off', async () => {
    const settingsPath = turnOffAskingAboutUnsentComments();
    const { app, client } = await startWithClient({ settingsPath });
    await app.comment(await app.openReview(), 'Not sent yet');
    await startReview(app, client, WEB_BRANCHES);

    const answer = await callTool(client, 'end_review', {});

    expect(answer).toMatchObject({ isError: false });
  });

  it('refuses to end when the agent gave no session id', async () => {
    const { client } = await startWithClient({ sessionId: null });

    const answer = await callTool(client, 'end_review', {});

    expect(answer).toMatchObject({ isError: true });
    expect(answer.text).toContain('cannot tell which agent session this is');
  });
});
