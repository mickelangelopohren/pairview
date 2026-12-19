import type { IncomingMessage } from 'node:http';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

// 1 MiB: far more than a comment needs.
const BODY_LIMIT_BYTES = 1024 * 1024;
const JSON_TYPE = 'application/json';

// Undefined for a request that sends no body.
export async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const text = await readText(request);
  const contentType = request.headers['content-type'];

  if (text === '' && contentType === undefined) return undefined;

  if (!isJson(contentType)) {
    throw createBodyError(HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE, 'The body must be JSON.');
  }

  return parseJson(text);
}

function readText(request: IncomingMessage): Promise<string> {
  const declaredLength = Number(request.headers['content-length'] ?? 0);

  if (declaredLength > BODY_LIMIT_BYTES) return Promise.reject(createTooLargeError());

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let length = 0;

    // Drops the rest instead of closing the connection, which some systems would reset before
    // the client reads the error.
    const collect = (chunk: Buffer): void => {
      length += chunk.length;

      if (length > BODY_LIMIT_BYTES) {
        request.off('data', collect);
        request.resume();
        reject(createTooLargeError());

        return;
      }

      chunks.push(chunk);
    };

    request.on('data', collect);
    request.once('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    request.once('error', reject);
  });
}

function isJson(contentType: string | undefined): boolean {
  const mediaType = contentType?.split(';')[0]?.trim().toLowerCase();

  return mediaType === JSON_TYPE;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text, refusePrototypeKeys);
  } catch {
    throw createBodyError(HTTP_STATUS.BAD_REQUEST, 'The body is not valid JSON.');
  }
}

// Such keys could change the prototype of objects built from the body later on.
function refusePrototypeKeys(key: string, value: unknown): unknown {
  const isPrototypeKey = key === '__proto__' || (key === 'constructor' && hasPrototype(value));

  if (isPrototypeKey) throw new Error(`The body has the key ${key}.`);

  return value;
}

function hasPrototype(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'prototype' in value;
}

function createTooLargeError(): ApiError {
  return createBodyError(HTTP_STATUS.PAYLOAD_TOO_LARGE, 'The body is larger than 1 MiB.');
}

function createBodyError(status: number, message: string): ApiError {
  return new ApiError(status, { code: 'invalid-request', message });
}
