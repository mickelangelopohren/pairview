import { mkdirSync, writeFileSync } from 'node:fs';
import { Agent, request as sendRawRequest } from 'node:http';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { TestApp } from '../../support/helpers/test-app.js';
import { createTempFolder } from '../../support/helpers/test-project.js';

function createWebFolder(): string {
  const folder = join(createTempFolder(), 'web');
  mkdirSync(folder);
  writeFileSync(join(folder, 'index.html'), '<title>Pairview</title>');

  return folder;
}

// fetch would refuse to send an address like //api/projects.
function getRawPath(origin: string, path: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const outgoing = sendRawRequest(`${origin}/`, { path }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });

    outgoing.once('error', reject);
    outgoing.end();
  });
}

const CHUNK = 'x'.repeat(64 * 1024);
const CHUNKS_OVER_LIMIT = 20;

// Sent in chunks, so the server only finds out it is too large while reading it.
function putChunked(app: TestApp, agent: Agent, chunks: readonly string[]): Promise<number> {
  return new Promise((resolve) => {
    const headers = { authorization: `Bearer ${app.token}`, 'content-type': 'application/json' };
    const options = { method: 'PUT', agent, headers };
    const outgoing = sendRawRequest(`${app.origin}/api/projects-folder`, options, (response) => {
      response.resume();
      response.once('end', () => {
        resolve(response.statusCode ?? 0);
      });
    });

    outgoing.once('error', () => {
      resolve(0);
    });
    chunks.forEach((chunk) => outgoing.write(chunk));
    outgoing.end();
  });
}

describe('server', () => {
  it('answers a HEAD request with the headers of a GET, without the body', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    const response = await fetch(app.origin, { method: 'HEAD' });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toBe('');
  });

  it('says an address does not exist before it checks the token', async () => {
    const app = await TestApp.start();

    const response = await fetch(`${app.origin}/api/missing`);

    expect(response.status).toBe(404);
  });

  it('refuses a query that names a field twice', async () => {
    const app = await TestApp.start();
    const opened = await app.openReview();
    const query = `snapshotId=${opened.snapshot.id}&mode=round&mode=full`;

    const response = await app.call('GET', `/reviews/${opened.review.id}/files?${query}`);

    expect(response).toMatchObject({ status: 400, body: { details: [{ field: 'mode' }] } });
  });

  it('answers a body over 1 MiB with an error, not a broken connection', async () => {
    const app = await TestApp.start();

    const response = await app.call('PUT', '/projects-folder', { path: 'x'.repeat(2 ** 21) });

    expect(response).toMatchObject({ status: 413, body: { code: 'invalid-request' } });
  });

  it('keeps answering on a connection that sent a body too large to read', async () => {
    const app = await TestApp.start();
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    onTestFinished(() => {
      agent.destroy();
    });

    const tooLarge = await putChunked(app, agent, Array<string>(CHUNKS_OVER_LIMIT).fill(CHUNK));
    const next = await putChunked(app, agent, ['{"path":"/missing"}']);

    expect([tooLarge, next]).toEqual([413, 404]);
  });

  it('reads an address starting with // as a path, not as another host', async () => {
    const app = await TestApp.start({ webFolder: createWebFolder() });

    expect(await getRawPath(app.origin, '//index.html')).toBe(404);
  });

  it('can be closed twice', async () => {
    const app = await TestApp.start();

    await app.stop();

    await expect(app.stop()).resolves.toBeUndefined();
  });
});
