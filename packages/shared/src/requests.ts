import Type, { type Static } from 'typebox';

// Fields that are not listed are refused.
const strict = Object.freeze({ additionalProperties: false });

const id = Type.String({ minLength: 1 });
const filePath = Type.String({ minLength: 1 });
const gitRef = Type.String({ pattern: '^[^\\p{Cc}]+$' });
const comparisonMode = Type.Union([Type.Literal('round'), Type.Literal('full')]);
const diffSide = Type.Union([Type.Literal('old'), Type.Literal('new')]);
const contentHash = Type.Union([Type.String(), Type.Null()]);

export const projectParams = Type.Object({ repoId: id });
export const reviewParams = Type.Object({ reviewId: id });
export const commentParams = Type.Object({ reviewId: id, commentId: id });

export const changeFolderBody = Type.Object({ path: Type.String({ minLength: 1 }) }, strict);
export const changeSettingsBody = Type.Object(
  {
    askBeforeEnding: Type.Optional(Type.Boolean()),
    askBeforeEndingWithUnsentComments: Type.Optional(Type.Boolean()),
  },
  { ...strict, minProperties: 1 },
);
export const openReviewBody = Type.Object({ repoId: id, baseRef: gitRef, headRef: gitRef }, strict);
export const sendReviewBody = Type.Object({ roundId: id, snapshotId: id }, strict);
export const endReviewBody = Type.Object({ allowUnsentComments: Type.Boolean() }, strict);
export const approveReviewBody = Type.Object(
  { message: Type.String(), allowUnsentComments: Type.Boolean() },
  strict,
);
export const exportQuery = Type.Object({ roundId: Type.Optional(id) }, strict);

export const changedFilesQuery = Type.Object({ snapshotId: id, mode: comparisonMode }, strict);
export const fileDiffQuery = Type.Object(
  { snapshotId: id, path: filePath, mode: comparisonMode },
  strict,
);
export const fileContentQuery = Type.Object({ snapshotId: id, path: filePath }, strict);

export const setViewedBody = Type.Union([
  Type.Object({ viewed: Type.Literal(true), path: filePath, contentHash }, strict),
  Type.Object({ viewed: Type.Literal(false), path: filePath }, strict),
]);

// Core decides whether a comment's body is blank.
export const addCommentBody = Type.Object(
  {
    roundId: id,
    path: filePath,
    side: diffSide,
    line: Type.Integer({ minimum: 1 }),
    codeLines: Type.Array(Type.String(), { minItems: 1 }),
    body: Type.String(),
  },
  strict,
);
export const editCommentBody = Type.Object({ body: Type.String() }, strict);

export type ChangeFolderBody = Static<typeof changeFolderBody>;
export type ChangeSettingsBody = Static<typeof changeSettingsBody>;
export type OpenReviewBody = Static<typeof openReviewBody>;
export type SendReviewBody = Static<typeof sendReviewBody>;
export type EndReviewBody = Static<typeof endReviewBody>;
export type ApproveReviewBody = Static<typeof approveReviewBody>;
export type ExportQuery = Static<typeof exportQuery>;
export type ChangedFilesQuery = Static<typeof changedFilesQuery>;
export type FileDiffQuery = Static<typeof fileDiffQuery>;
export type FileContentQuery = Static<typeof fileContentQuery>;
export type SetViewedBody = Static<typeof setViewedBody>;
export type AddCommentBody = Static<typeof addCommentBody>;
export type EditCommentBody = Static<typeof editCommentBody>;
