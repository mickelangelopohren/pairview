import fastify, { type FastifyInstance } from 'fastify';
import { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import type { Api } from './api.js';
import { registerCommentRoutes } from './comment-routes.js';
import { registerErrorHandlers } from './error-handlers.js';
import { registerFileRoutes } from './file-routes.js';
import { registerProjectRoutes } from './project-routes.js';
import { registerReviewRoutes } from './review-routes.js';
import { requireSessionToken } from './session-token.js';

// By default, Fastify changes invalid requests to make them fit instead of refusing them.
const VALIDATION_OPTIONS = Object.freeze({ coerceTypes: false, removeAdditional: false });

export interface ServerOptions {
  readonly rootDir: string;
  readonly token: string;
  readonly useCases: UseCases;
}

export function createServer({ rootDir, token, useCases }: ServerOptions): FastifyInstance {
  const app = fastify({
    logger: { level: 'error' },
    ajv: { customOptions: VALIDATION_OPTIONS },
  });
  const projects = new ProjectRegistry(rootDir, useCases.listProjects);

  registerErrorHandlers(app);

  app.register(
    (api: Api, _options, done) => {
      requireSessionToken(api, token);
      registerProjectRoutes(api, projects, useCases);
      registerReviewRoutes(api, projects, useCases);
      registerFileRoutes(api, useCases);
      registerCommentRoutes(api, useCases);
      done();
    },
    { prefix: '/api' },
  );

  return app;
}
