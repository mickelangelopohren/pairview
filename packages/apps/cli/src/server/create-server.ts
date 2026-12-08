import fastify, { type FastifyInstance } from 'fastify';
import { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import { registerCommentRoutes } from './comment-routes.js';
import { registerErrorHandlers } from './error-handlers.js';
import { registerFileRoutes } from './file-routes.js';
import { registerProjectRoutes } from './project-routes.js';
import { registerReviewRoutes } from './review-routes.js';
import { requireSessionToken } from './session-token.js';

export interface ServerOptions {
  readonly rootDir: string;
  readonly token: string;
  readonly useCases: UseCases;
}

export function createServer({ rootDir, token, useCases }: ServerOptions): FastifyInstance {
  const app = fastify({ logger: { level: 'error' } });
  const projects = new ProjectRegistry(rootDir, useCases.listProjects);

  registerErrorHandlers(app);

  app.register(
    (api, _options, done) => {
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
