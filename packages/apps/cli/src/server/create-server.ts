import fastify, { type FastifyInstance } from 'fastify';
import type { HasOpenedReviewActive, OpenedReviews } from '../page/opened-reviews.js';
import { ProjectRegistry } from '../project-registry.js';
import type { RootFolder } from '../root-folder.js';
import type { WebAssets } from '../web-assets.js';
import type { UseCases } from '../use-cases.js';
import type { UserSettings } from '../user-settings.js';
import type { Api } from './api.js';
import { registerCommentRoutes } from './comment-routes.js';
import { registerErrorHandlers } from './error-handlers.js';
import { registerFileRoutes } from './file-routes.js';
import { registerFolderRoutes } from './folder-routes.js';
import { registerProjectRoutes } from './project-routes.js';
import { registerReviewRoutes } from './review-routes.js';
import { requireSessionToken } from './session-token.js';
import { registerSettingsRoutes } from './settings-routes.js';
import { registerStatusRoutes } from './status-routes.js';
import { registerWebRoutes } from './web-routes.js';

// By default, Fastify changes invalid requests to make them fit instead of refusing them.
const VALIDATION_OPTIONS = Object.freeze({ coerceTypes: false, removeAdditional: false });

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

export function createServer(options: ServerOptions): FastifyInstance {
  const { rootFolder, userSettings, token, useCases, webAssets } = options;
  const { closesWhenReviewsEnd, openedReviews, hasOpenedReviewActive } = options;
  const app = fastify({
    logger: { level: 'error' },
    ajv: { customOptions: VALIDATION_OPTIONS },
  });
  const projects = new ProjectRegistry(rootFolder, useCases.listProjects);

  registerErrorHandlers(app);
  registerWebRoutes(app, webAssets);

  app.register(
    (api: Api, _options, done) => {
      requireSessionToken(api, token);
      registerFolderRoutes(api, rootFolder, projects);
      registerSettingsRoutes(api, userSettings);
      registerStatusRoutes(api, closesWhenReviewsEnd, hasOpenedReviewActive);
      registerProjectRoutes(api, projects, useCases);
      registerReviewRoutes(api, projects, openedReviews, useCases);
      registerFileRoutes(api, useCases);
      registerCommentRoutes(api, useCases);
      done();
    },
    { prefix: '/api' },
  );

  return app;
}
