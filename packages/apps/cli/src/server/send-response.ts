import type { ServerResponse } from 'node:http';
import type { WebAsset } from '../web-assets.js';
import { HTTP_STATUS } from './http-status.js';
import { SECURITY_HEADERS } from './web-routes.js';

const JSON_TYPE = 'application/json; charset=utf-8';

export function sendJson(response: ServerResponse, status: number, answer: unknown): void {
  const body = JSON.stringify(answer ?? null);

  response.writeHead(status, {
    'content-type': JSON_TYPE,
    'content-length': Buffer.byteLength(body),
  });
  response.end(body);
}

export function sendWebAsset(response: ServerResponse, { contentType, content }: WebAsset): void {
  const headers = {
    ...SECURITY_HEADERS,
    'content-type': contentType,
    'content-length': content.length,
  };

  response.writeHead(HTTP_STATUS.OK, headers);
  response.end(content);
}
