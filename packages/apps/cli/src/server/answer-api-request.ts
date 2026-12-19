import type { IncomingMessage } from 'node:http';
import { createRouteNotFoundError } from './describe-error.js';
import { readJsonBody } from './read-json-body.js';
import type { CheckedRequest, Router } from './router.js';
import type { TokenCheck } from './session-token.js';
import { checkRequestPart, type RequestPart } from './validate-request.js';
import type { z } from 'zod';

export interface ApiRequest {
  readonly request: IncomingMessage;
  readonly method: string;
  // Without the /api prefix.
  readonly path: string;
  readonly searchParams: URLSearchParams;
}

// Finds the route, checks the token and each part of the request, then runs the route.
export async function answerApiRequest(
  { request, method, path, searchParams }: ApiRequest,
  router: Router,
  checkToken: TokenCheck,
): Promise<unknown> {
  const found = router.find(method, path);

  if (found === null) throw createRouteNotFoundError();

  checkToken(request.headers.authorization);

  const body = method === 'GET' ? undefined : await readJsonBody(request);
  const { schema, handler } = found.route;
  const checkedRequest: CheckedRequest = {
    params: checkPart(schema.params, found.params, 'params'),
    query: checkPart(schema.querystring, readQuery(searchParams), 'querystring'),
    body: checkPart(schema.body, body, 'body'),
  };

  return await handler(checkedRequest);
}

// A part the route has no schema for is not read.
function checkPart(schema: z.ZodType | undefined, data: unknown, part: RequestPart): unknown {
  if (schema === undefined) return undefined;

  return checkRequestPart(schema, data, part);
}

// A name given more than once becomes a list, which the schemas refuse.
function readQuery(searchParams: URLSearchParams): Record<string, string | string[]> {
  const query: Record<string, string | string[]> = {};

  for (const name of new Set(searchParams.keys())) {
    const values = searchParams.getAll(name);

    query[name] = values.length === 1 ? (values[0] ?? '') : values;
  }

  return query;
}
