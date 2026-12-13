import {
  createAddComment,
  createDeleteComment,
  createEditComment,
  createEndReview,
  createExportForAgent,
  createFindReview,
  createGetChangedFiles,
  createGetFileContent,
  createGetFileDiff,
  createHasActiveReview,
  createListProjects,
  createListRefs,
  createOpenReview,
  createRefreshReview,
  createSendReview,
  createSetViewed,
  type AddComment,
  type DeleteComment,
  type EditComment,
  type EndReview,
  type ExportForAgent,
  type FindReview,
  type GetChangedFiles,
  type GetFileContent,
  type GetFileDiff,
  type HasActiveReview,
  type LineDiff,
  type ListeningRepository,
  type ListProjects,
  type ListRefs,
  type LoadReviewDependencies,
  type OpenReview,
  type RefreshReview,
  type SendReview,
  type SetViewed,
} from '@pairview/core';

export interface UseCaseDependencies extends LoadReviewDependencies {
  readonly lineDiff: LineDiff;
  readonly listenings: ListeningRepository;
}

export interface UseCases {
  readonly listProjects: ListProjects;
  readonly listRefs: ListRefs;
  readonly openReview: OpenReview;
  readonly refreshReview: RefreshReview;
  readonly getChangedFiles: GetChangedFiles;
  readonly getFileDiff: GetFileDiff;
  readonly getFileContent: GetFileContent;
  readonly setViewed: SetViewed;
  readonly addComment: AddComment;
  readonly editComment: EditComment;
  readonly deleteComment: DeleteComment;
  readonly sendReview: SendReview;
  readonly endReview: EndReview;
  readonly exportForAgent: ExportForAgent;
  readonly findReview: FindReview;
  readonly hasActiveReview: HasActiveReview;
}

export function createUseCases(dependencies: UseCaseDependencies): UseCases {
  return {
    listProjects: createListProjects(dependencies),
    listRefs: createListRefs(dependencies),
    openReview: createOpenReview(dependencies),
    refreshReview: createRefreshReview(dependencies),
    getChangedFiles: createGetChangedFiles(dependencies),
    getFileDiff: createGetFileDiff(dependencies),
    getFileContent: createGetFileContent(dependencies),
    setViewed: createSetViewed(dependencies),
    addComment: createAddComment(dependencies),
    editComment: createEditComment(dependencies),
    deleteComment: createDeleteComment(dependencies),
    sendReview: createSendReview(dependencies),
    endReview: createEndReview(dependencies),
    exportForAgent: createExportForAgent(dependencies),
    findReview: createFindReview(dependencies),
    hasActiveReview: createHasActiveReview(dependencies),
  };
}
