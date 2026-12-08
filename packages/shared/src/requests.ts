import { z } from 'zod';

const id = z.string().min(1);
const filePath = z.string().min(1);
const gitRef = z.string().regex(/^[^\p{Cc}]+$/u, 'Must be a branch name');
const comparisonMode = z.enum(['round', 'full']);

export const projectParams = z.object({ repoId: id });
export const reviewParams = z.object({ reviewId: id });
export const commentParams = z.object({ reviewId: id, commentId: id });

export const openReviewBody = z.object({ repoId: id, baseRef: gitRef, headRef: gitRef });
export const sendReviewBody = z.object({ roundId: id, snapshotId: id });
export const exportQuery = z.object({ roundId: id.exactOptional() });

export const changedFilesQuery = z.object({ snapshotId: id, mode: comparisonMode });
export const fileDiffQuery = z.object({ snapshotId: id, path: filePath, mode: comparisonMode });
export const fileContentQuery = z.object({ snapshotId: id, path: filePath });

export const setViewedBody = z.discriminatedUnion('viewed', [
  z.object({ viewed: z.literal(true), path: filePath, contentHash: z.string().nullable() }),
  z.object({ viewed: z.literal(false), path: filePath }),
]);

// Core decides whether a comment's body is blank.
export const addCommentBody = z.object({
  roundId: id,
  path: filePath,
  side: z.enum(['old', 'new']),
  line: z.int().positive(),
  codeLine: z.string(),
  body: z.string(),
});
export const editCommentBody = z.object({ body: z.string() });

export type OpenReviewBody = z.infer<typeof openReviewBody>;
export type SendReviewBody = z.infer<typeof sendReviewBody>;
export type ExportQuery = z.infer<typeof exportQuery>;
export type ChangedFilesQuery = z.infer<typeof changedFilesQuery>;
export type FileDiffQuery = z.infer<typeof fileDiffQuery>;
export type FileContentQuery = z.infer<typeof fileContentQuery>;
export type SetViewedBody = z.infer<typeof setViewedBody>;
export type AddCommentBody = z.infer<typeof addCommentBody>;
export type EditCommentBody = z.infer<typeof editCommentBody>;
