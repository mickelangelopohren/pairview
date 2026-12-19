import type { z } from 'zod';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// The zod schemas a route checks its parts with. A part without one is not read.
export interface RouteSchema {
  readonly params?: z.ZodType;
  readonly querystring?: z.ZodType;
  readonly body?: z.ZodType;
}

type Checked<
  Schema extends RouteSchema,
  Part extends keyof RouteSchema,
> = Schema[Part] extends z.ZodType ? z.output<Schema[Part]> : undefined;

export interface RouteRequest<Schema extends RouteSchema> {
  readonly params: Checked<Schema, 'params'>;
  readonly query: Checked<Schema, 'querystring'>;
  readonly body: Checked<Schema, 'body'>;
}

// Its answer is sent as JSON. An ApiError it throws is sent as that error.
export type RouteHandler<Schema extends RouteSchema> = (request: RouteRequest<Schema>) => unknown;

export interface RouteOptions<Schema extends RouteSchema> {
  readonly schema: Schema;
}

export interface AddRoute {
  (path: string, handler: RouteHandler<RouteSchema>): void;
  <Schema extends RouteSchema>(
    path: string,
    options: RouteOptions<Schema>,
    handler: RouteHandler<Schema>,
  ): void;
}

// Where the routes of the JSON API are added, each at a path such as /reviews/:reviewId.
export interface Api {
  readonly get: AddRoute;
  readonly post: AddRoute;
  readonly put: AddRoute;
  readonly patch: AddRoute;
  readonly delete: AddRoute;
}
