import { addCommentBody, commentParams, editCommentBody, reviewParams } from '@pairview/shared';
import type { UseCases } from '../use-cases.js';
import type { Api } from './api.js';
import { unwrap } from './use-case-errors.js';

export function registerCommentRoutes(
  api: Api,
  { addComment, editComment, deleteComment }: UseCases,
): void {
  api.post(
    '/reviews/:reviewId/comments',
    { schema: { params: reviewParams, body: addCommentBody } },
    async (request) => {
      const { reviewId } = request.params;
      const result = await addComment({ ...request.body, reviewId });

      return unwrap(result);
    },
  );

  api.patch(
    '/reviews/:reviewId/comments/:commentId',
    { schema: { params: commentParams, body: editCommentBody } },
    async (request) => {
      const { body } = request.body;
      const result = await editComment({ ...request.params, body });

      return unwrap(result);
    },
  );

  api.delete(
    '/reviews/:reviewId/comments/:commentId',
    { schema: { params: commentParams } },
    async (request) => {
      const result = await deleteComment(request.params);

      return unwrap(result);
    },
  );
}
