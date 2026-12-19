import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import type { HasOpenedReviewActive, OpenedReviews } from '../page/opened-reviews.js';
import { ProjectRegistry } from '../project-registry.js';
import type { RootFolder } from '../root-folder.js';
import type { WebAssets } from '../web-assets.js';
import type { UseCases } from '../use-cases.js';
import type { UserSettings } from '../user-settings.js';
import { answerApiRequest } from './answer-api-request.js';
import { registerCommentRoutes } from './comment-routes.js';
import { createRouteNotFoundError, describeError } from './describe-error.js';
import { registerFileRoutes } from './file-routes.js';
import { registerFolderRoutes } from './folder-routes.js';
import { HTTP_STATUS } from './http-status.js';
import { registerProjectRoutes } from './project-routes.js';
import { registerReviewRoutes } from './review-routes.js';
import { Router } from './router.js';
import { sendJson, sendWebAsset } from './send-response.js';
import { createTokenCheck, type TokenCheck } from './session-token.js';
import { registerSettingsRoutes } from './settings-routes.js';
import { registerStatusRoutes } from './status-routes.js';
import { findWebAsset } from './web-routes.js';

const API_PREFIX = '/api';

export interface ServerOptions {
  readonly rootFolder: RootFolder;
  readonly userSettings: UserSettings;
  readonly token: string;
  readonly useCases: UseCases;
  readonly webAssets: WebAssets;
  readonly closesWhenReviewsEnd: boolean;
  readonly openedReviews: OpenedReviews;
  readonly hasOpenedReviewActive: HasOpenedReviewActive;
}

export interface PairviewServer {
  // Resolves with the server's origin, such as http://127.0.0.1:4870.
  listen(host: string, port: number): Promise<string>;
  // Waits for the requests being answered.
  close(): Promise<void>;
}

interface RequestContext {
  readonly router: Router;
  readonly checkToken: TokenCheck;
  readonly webAssets: WebAssets;
}

export function createServer(options: ServerOptions): PairviewServer {
  const context: RequestContext = {
    router: createRouter(options),
    checkToken: createTokenCheck(options.token),
    webAssets: options.webAssets,
  };
  const server = createHttpServer((request, response) => {
    void answerRequest(request, response, context);
  });

  return {
    listen: (host, port) => listen(server, host, port),
    // Node calls back with an error when the server is already closed, which changes nothing.
    close: () =>
      new Promise((resolve) => {
        server.close(() => {
          resolve();
        });
      }),
  };
}

function createRouter(options: ServerOptions): Router {
  const { rootFolder, userSettings, useCases } = options;
  const { closesWhenReviewsEnd, openedReviews, hasOpenedReviewActive } = options;
  const router = new Router();
  const projects = new ProjectRegistry(rootFolder, useCases.listProjects);

  registerFolderRoutes(router, rootFolder, projects);
  registerSettingsRoutes(router, userSettings);
  registerStatusRoutes(router, closesWhenReviewsEnd, hasOpenedReviewActive);
  registerProjectRoutes(router, projects, useCases);
  registerReviewRoutes(router, projects, openedReviews, useCases);
  registerFileRoutes(router, useCases);
  registerCommentRoutes(router, useCases);

  return router;
}

async function answerRequest(
  request: IncomingMessage,
  response: ServerResponse,
  { router, checkToken, webAssets }: RequestContext,
): Promise<void> {
  // Joined, not resolved against a base, so that an address like //host stays a path.
  const { pathname, searchParams } = new URL(`http://localhost${request.url ?? '/'}`);
  // A HEAD request is answered as a GET, and Node leaves out the body.
  const method = request.method === 'HEAD' ? 'GET' : (request.method ?? 'GET');

  try {
    if (pathname.startsWith(`${API_PREFIX}/`)) {
      const path = pathname.slice(API_PREFIX.length);
      const answer = await answerApiRequest(
        { request, method, path, searchParams },
        router,
        checkToken,
      );

      sendJson(response, HTTP_STATUS.OK, answer);

      return;
    }

    const asset = findWebAsset(method, pathname, webAssets);

    if (asset === null) throw createRouteNotFoundError();

    sendWebAsset(response, asset);
  } catch (error) {
    sendError(request, response, error);
  }
}

function sendError(request: IncomingMessage, response: ServerResponse, error: unknown): void {
  const { status, response: errorResponse } = describeError(error);

  if (status >= HTTP_STATUS.INTERNAL_ERROR) console.error(error);

  // A body left unread, as when it is too large, would otherwise keep the connection busy.
  if (!request.complete) response.setHeader('connection', 'close');

  sendJson(response, status, errorResponse);
}

function listen(
  server: ReturnType<typeof createHttpServer>,
  host: string,
  port: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.off('error', reject);

      const address = server.address() as AddressInfo;

      resolve(`http://${host}:${String(address.port)}`);
    });
  });
}
