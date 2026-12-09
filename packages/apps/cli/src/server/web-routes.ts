import type { FastifyInstance } from 'fastify';
import type { WebAssets } from '../web-assets.js';

const HOME_PAGE = '/index.html';

// The page shows code from the reviewed project, so only Pairview's own scripts may run in it.
// The diff library needs inline styles.
const SECURITY_HEADERS = Object.freeze({
  'content-security-policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
});

export function registerWebRoutes(app: FastifyInstance, assets: WebAssets): void {
  app.get('/*', (request, reply) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const address = pathname === '/' ? HOME_PAGE : pathname;
    const asset = assets.get(address);

    if (asset === undefined) {
      reply.callNotFound();

      return reply;
    }

    return reply.headers(SECURITY_HEADERS).type(asset.contentType).send(asset.content);
  });
}
