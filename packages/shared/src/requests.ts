import { z } from 'zod';

const id = z.string().min(1);
const filePath = z.string().min(1);
const gitRef = z.string().regex(/^[^\p{Cc}]+$/u);
const comparisonMode = z.enum(['round', 'full']);
const diffSide = z.enum(['old', 'new']);
const contentHash = z.string().nullable();

export const projectParams = z.object({ repoId: id });
export const reviewParams = z.object({ reviewId: id });
export const commentParams = z.object({ reviewId: id, commentId: id });

export const changeFolderBody = z.strictObject({ path: z.string().min(1) });
export const changeSettingsBody = z
  .strictObject({
    askBeforeEnding: z.boolean().exactOptional(),
    askBeforeEndingWithUnsentComments: z.boolean().exactOptional(),
  })
  .refine((settings) => Object.keys(settings).length > 0, 'must name at least one setting');
export const openReviewBody = z.strictObject({ repoId: id, baseRef: gitRef, headRef: gitRef });
export const sendReviewBody = z.strictObject({ roundId: id, snapshotId: id });
export const endReviewBody = z.strictObject({ allowUnsentComments: z.boolean() });
export const approveReviewBody = z.strictObject({
  message: z.string(),
  allowUnsentComments: z.boolean(),
});
export const exportQuery = z.strictObject({ roundId: id.exactOptional() });

export const changedFilesQuery = z.strictObject({ snapshotId: id, mode: comparisonMode });
export const fileDiffQuery = z.strictObject({
  snapshotId: id,
  path: filePath,
  mode: comparisonMode,
});
export const fileBytesQuery = fileDiffQuery;
export const fileContentQuery = z.strictObject({ snapshotId: id, path: filePath });

export const setViewedBody = z.discriminatedUnion('viewed', [
  z.strictObject({ viewed: z.literal(true), path: filePath, contentHash }),
  z.strictObject({ viewed: z.literal(false), path: filePath }),
]);

// Core decides whether a comment's body is blank.
export const addCommentBody = z.discriminatedUnion('wholeFile', [
  z.strictObject({
    wholeFile: z.literal(false).exactOptional(),
    roundId: id,
    path: filePath,
    side: diffSide,
    line: z.int().min(1),
    codeLines: z.array(z.string()).min(1),
    body: z.string(),
  }),
  z.strictObject({
    wholeFile: z.literal(true),
    roundId: id,
    path: filePath,
    body: z.string(),
  }),
]);
export const editCommentBody = z.strictObject({ body: z.string() });

export type ChangeFolderBody = z.infer<typeof changeFolderBody>;
export type ChangeSettingsBody = z.infer<typeof changeSettingsBody>;
export type OpenReviewBody = z.infer<typeof openReviewBody>;
export type SendReviewBody = z.infer<typeof sendReviewBody>;
export type EndReviewBody = z.infer<typeof endReviewBody>;
export type ApproveReviewBody = z.infer<typeof approveReviewBody>;
export type ExportQuery = z.infer<typeof exportQuery>;
export type ChangedFilesQuery = z.infer<typeof changedFilesQuery>;
export type FileDiffQuery = z.infer<typeof fileDiffQuery>;
export type FileBytesQuery = z.infer<typeof fileBytesQuery>;
export type FileContentQuery = z.infer<typeof fileContentQuery>;
export type SetViewedBody = z.infer<typeof setViewedBody>;
export type AddCommentBody = z.infer<typeof addCommentBody>;
export type EditCommentBody = z.infer<typeof editCommentBody>;
