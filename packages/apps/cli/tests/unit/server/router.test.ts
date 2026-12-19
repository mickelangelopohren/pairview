import { reviewParams } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../src/server/api-error.js';
import { Router } from '../../../src/server/router.js';

function createRouter(): Router {
  const router = new Router();

  router.get('/projects', () => 'projects');
  router.post('/reviews/:reviewId/send', { schema: { params: reviewParams } }, () => 'sent');

  return router;
}

describe('Router', () => {
  it('finds a route by its method and path', () => {
    const found = createRouter().find('GET', '/projects');

    expect(found?.route.handler({ params: {}, query: {}, body: undefined })).toBe('projects');
  });

  it('reads each param from the path, decoded', () => {
    const found = createRouter().find('POST', '/reviews/a%20b/send');

    expect(found?.params).toEqual({ reviewId: 'a b' });
    expect(found?.route.schema.params).toBe(reviewParams);
  });

  it.each([
    ['another method', 'GET', '/reviews/1/send'],
    ['an unknown path', 'GET', '/missing'],
    ['one more part', 'GET', '/projects/1'],
    ['a trailing slash', 'GET', '/projects/'],
  ])('finds nothing for %s', (_case, method, path) => {
    expect(createRouter().find(method, path)).toBeNull();
  });

  it('refuses a param that is not encoded correctly', () => {
    const find = (): unknown => createRouter().find('POST', '/reviews/%E0/send');

    expect(find).toThrow(ApiError);
  });
});
