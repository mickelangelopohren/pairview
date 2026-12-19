import type { IncomingMessage } from 'node:http';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../src/server/api-error.js';
import { readJsonBody } from '../../../src/server/read-json-body.js';

const MEBIBYTE = 1024 * 1024;

function createRequest(body: string, headers: Record<string, string> = {}): IncomingMessage {
  const request = Readable.from(body === '' ? [] : [Buffer.from(body)]);

  return Object.assign(request, { headers }) as unknown as IncomingMessage;
}

const JSON_HEADERS = Object.freeze({ 'content-type': 'application/json' });

async function statusOf(request: IncomingMessage): Promise<number> {
  const error: unknown = await readJsonBody(request).catch((caught: unknown) => caught);

  return error instanceof ApiError ? error.status : 0;
}

describe('readJsonBody', () => {
  it('reads a JSON body', async () => {
    const request = createRequest('{"body":"Rename"}', {
      'content-type': 'application/json; charset=utf-8',
    });

    expect(await readJsonBody(request)).toEqual({ body: 'Rename' });
  });

  it('gives undefined for a request without a body', async () => {
    expect(await readJsonBody(createRequest(''))).toBeUndefined();
  });

  it('refuses a body that is not JSON', async () => {
    expect(await statusOf(createRequest('hello', { 'content-type': 'text/plain' }))).toBe(415);
  });

  it.each(['{', '', '{"__proto__":{"admin":true}}', '{"constructor":{"prototype":{}}}'])(
    'refuses %j',
    async (body) => {
      expect(await statusOf(createRequest(body, JSON_HEADERS))).toBe(400);
    },
  );

  it('refuses a body over 1 MiB', async () => {
    const body = `"${'x'.repeat(MEBIBYTE)}"`;

    expect(await statusOf(createRequest(body, JSON_HEADERS))).toBe(413);
  });

  it('refuses a body that says it is over 1 MiB before reading it', async () => {
    const headers = { ...JSON_HEADERS, 'content-length': String(MEBIBYTE + 1) };

    expect(await statusOf(createRequest('{}', headers))).toBe(413);
  });
});
