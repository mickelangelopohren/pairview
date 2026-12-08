import { addCommentBody, commentParams, editCommentBody, reviewParams } from '@pairview/shared';
import type { FastifyInstance } from 'fastify';
import type { UseCases } from '../use-cases.js';
import { parseRequest } from './parse-request.js';
import { unwrap } from './use-case-errors.js';

export function registerCommentRoutes(
  api: FastifyInstance,
  { addComment, editComment, deleteComment }: UseCases,
): void {
  api.post('/reviews/:reviewId/comments', async (request) => {
    const { reviewId } = parseRequest(reviewParams, request.params);
    const body = parseRequest(addCommentBody, request.body);
    const result = await addComment({ ...body, reviewId });

    return unwrap(result);
  });

  api.patch('/reviews/:reviewId/comments/:commentId', async (request) => {
    const params = parseRequest(commentParams, request.params);
    const { body } = parseRequest(editCommentBody, request.body);
    const result = await editComment({ ...params, body });

    return unwrap(result);
  });

  api.delete('/reviews/:reviewId/comments/:commentId', async (request) => {
    const params = parseRequest(commentParams, request.params);
    const result = await deleteComment(params);

    return unwrap(result);
  });
}
