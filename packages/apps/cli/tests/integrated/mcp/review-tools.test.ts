import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';
import { callTool, connectMcpClient } from '../../support/helpers/test-mcp-client.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

interface ListedReview {
  readonly id: string;
  readonly baseRef: string;
  readonly headRef: string;
  readonly status: string;
  readonly endedAt: string | null;
  readonly openRoundNumber: number;
  readonly sentRounds: readonly { readonly id: string; readonly commentCount: number }[];
}

async function startWithClient(): Promise<{ app: TestApp; client: Client }> {
  const app = await TestApp.start();
  const client = await connectMcpClient(app.databasePath);

  return { app, client };
}

// A review whose first round was sent with one comment, and whose second round has another.
async function sendFirstRound(app: TestApp): Promise<string> {
  const loaded = await app.openReview();
  await app.comment(loaded, 'Rename 2 to two');
  await app.send(loaded);
  const next = await app.openReview();
  await app.comment(next, 'Still being written');

  return loaded.review.id;
}

async function listReviews(client: Client, folder: string): Promise<readonly ListedReview[]> {
  const { text } = await callTool(client, 'list_reviews', { folder });

  return JSON.parse(text) as readonly ListedReview[];
}

describe('list_reviews', () => {
  it('lists the reviews saved by the web app, from a folder inside the project', async () => {
    const { app, client } = await startWithClient();
    const reviewId = await sendFirstRound(app);
    const folder = join(app.project.path, 'src');
    mkdirSync(folder);

    const reviews = await listReviews(client, folder);

    expect(reviews).toEqual([
      expect.objectContaining({
        id: reviewId,
        baseRef: 'main',
        headRef: 'feature',
        status: 'active',
        endedAt: null,
        openRoundNumber: 2,
        sentRounds: [expect.objectContaining({ number: 1, commentCount: 1 })],
      }),
    ]);
  });

  it('says that a review has ended, and when', async () => {
    const { app, client } = await startWithClient();
    const reviewId = await sendFirstRound(app);
    await app.callOk('POST', `/reviews/${reviewId}/end`, { allowUnsentComments: true });

    const [review] = await listReviews(client, app.project.path);

    expect(review?.status).toBe('ended');
    expect(review?.endedAt).not.toBeNull();
  });

  it('says when the project has no reviews yet', async () => {
    const { app, client } = await startWithClient();

    expect(await callTool(client, 'list_reviews', { folder: app.project.path })).toEqual({
      text: `${app.project.path} has no Pairview reviews yet.`,
      isError: false,
    });
  });

  it('says when the folder is not inside a git project', async () => {
    const { client } = await startWithClient();
    const folder = createTempFolder();

    expect(await callTool(client, 'list_reviews', { folder })).toEqual({
      text: `${folder} is not inside a git project.`,
      isError: true,
    });
  });

  it('asks for an absolute path', async () => {
    const { client } = await startWithClient();

    expect(await callTool(client, 'list_reviews', { folder: 'src' })).toEqual({
      text: 'Give an absolute path, not "src".',
      isError: true,
    });
  });
});

describe('read_round', () => {
  it('reads the comments of the last sent round as Markdown', async () => {
    const { app, client } = await startWithClient();
    const reviewId = await sendFirstRound(app);

    const { text, isError } = await callTool(client, 'read_round', { reviewId });

    expect(isError).toBe(false);
    expect(text).toContain('# Review round 1');
    expect(text).toContain('Rename 2 to two');
    expect(text).not.toContain('Still being written');
  });

  it('reads the round it is asked for', async () => {
    let last = performance.now();
    const steps: string[] = [];
    const step = (name: string): void => {
      const now = performance.now();
      steps.push(`${name}=${String(Math.round(now - last))}`);
      last = now;
    };
    onTestFinished(() => {
      process.stderr.write(`SPIKE read_round ${steps.join(" ")}\n`);
    });
    const { app, client } = await startWithClient();
    step('start');
    const loaded = await app.openReview();
    step('open1');
    await app.comment(loaded, 'Rename 2 to two');
    step('comment1');
    await app.send(loaded);
    step('send1');
    const next = await app.openReview();
    step('open2');
    await app.comment(next, 'Still being written');
    step('comment2');
    const reviewId = loaded.review.id;
    const third = await app.openReview();
    step('open3');
    await app.send(third);
    step('send2');
    const [review] = await listReviews(client, app.project.path);
    step('list');
    const roundId = review?.sentRounds[0]?.id;

    const { text } = await callTool(client, 'read_round', { reviewId, roundId });
    step('read');

    expect(text).toContain('# Review round 1');
    expect(text).not.toContain('Still being written');
  });

  it('cannot read the round still being written', async () => {
    const { app, client } = await startWithClient();
    const loaded = await app.openReview();

    const answer = await callTool(client, 'read_round', {
      reviewId: loaded.review.id,
      roundId: loaded.review.openRound.id,
    });

    expect(answer).toEqual({
      text: 'This round is still being written in Pairview, so it cannot be read yet.',
      isError: true,
    });
  });

  it('says when no round was sent yet', async () => {
    const { app, client } = await startWithClient();
    const loaded = await app.openReview();

    const answer = await callTool(client, 'read_round', { reviewId: loaded.review.id });

    expect(answer).toEqual({
      text: 'No round of this review was sent yet. The user sends it from Pairview.',
      isError: true,
    });
  });

  it('says when the review or the round does not exist', async () => {
    const { app, client } = await startWithClient();
    const reviewId = await sendFirstRound(app);

    expect(await callTool(client, 'read_round', { reviewId: 'unknown' })).toEqual({
      text: 'There is no review with this id. Call list_reviews to find it.',
      isError: true,
    });
    expect(await callTool(client, 'read_round', { reviewId, roundId: 'unknown' })).toEqual({
      text: 'This review has no round with this id. Call list_reviews to find it.',
      isError: true,
    });
  });
});
