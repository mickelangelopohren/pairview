import { ApiError } from './api-error.js';
import type { AddRoute, Api, Method, RouteHandler, RouteOptions, RouteSchema } from './api.js';
import { HTTP_STATUS } from './http-status.js';

const PARAM_PREFIX = ':';
const NO_SCHEMA: RouteSchema = Object.freeze({});

// Each part as its schema read it.
export interface CheckedRequest {
  readonly params: unknown;
  readonly query: unknown;
  readonly body: unknown;
}

export interface Route {
  readonly schema: RouteSchema;
  readonly handler: (request: CheckedRequest) => unknown;
}

export interface FoundRoute {
  readonly route: Route;
  readonly params: Readonly<Record<string, string>>;
}

interface StoredRoute extends Route {
  readonly method: Method;
  readonly segments: readonly string[];
}

export class Router implements Api {
  private readonly routes: StoredRoute[] = [];

  readonly get = this.adder('GET');
  readonly post = this.adder('POST');
  readonly put = this.adder('PUT');
  readonly patch = this.adder('PATCH');
  readonly delete = this.adder('DELETE');

  // Null when no route has this method and path.
  find(method: string, path: string): FoundRoute | null {
    const segments = path.split('/');

    for (const route of this.routes) {
      if (route.method !== method) continue;

      const params = matchSegments(route.segments, segments);

      if (params !== null) return { route, params };
    }

    return null;
  }

  private adder(method: Method): AddRoute {
    return (
      path: string,
      optionsOrHandler: RouteOptions<RouteSchema> | RouteHandler<RouteSchema>,
      lastHandler?: RouteHandler<RouteSchema>,
    ): void => {
      const isHandler = typeof optionsOrHandler === 'function';
      const schema = isHandler ? NO_SCHEMA : optionsOrHandler.schema;
      const handler = isHandler ? optionsOrHandler : lastHandler;

      if (handler === undefined) throw new Error(`The route ${path} has no handler.`);

      // A request reaches the handler only once its schema has read it, giving it these types.
      const checkedHandler = handler as (request: CheckedRequest) => unknown;

      this.routes.push({ method, segments: path.split('/'), schema, handler: checkedHandler });
    };
  }
}

function matchSegments(
  routeSegments: readonly string[],
  pathSegments: readonly string[],
): Record<string, string> | null {
  if (routeSegments.length !== pathSegments.length) return null;

  const params: Record<string, string> = {};

  for (const [index, routeSegment] of routeSegments.entries()) {
    const pathSegment = pathSegments[index] ?? '';

    if (routeSegment.startsWith(PARAM_PREFIX)) {
      params[routeSegment.slice(PARAM_PREFIX.length)] = decodeSegment(pathSegment);
      continue;
    }

    if (routeSegment !== pathSegment) return null;
  }

  return params;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, {
      code: 'invalid-request',
      message: 'The address is not encoded correctly.',
    });
  }
}
