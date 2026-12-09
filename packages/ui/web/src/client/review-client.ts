import type {
  AddCommentBody,
  ChangedFilesQuery,
  ChangedFilesResponse,
  FileDiffQuery,
  FileDiffResponse,
  LoadedReviewResponse,
  OpenReviewBody,
  ProjectsFolderResponse,
  ProjectsResponse,
  RefsResponse,
  ReviewResponse,
  SendReviewBody,
  SetViewedBody,
} from '@pairview/shared';

// Every method rejects with a ClientError when the backend refuses the request.
export interface ReviewClient {
  getProjectsFolder(): Promise<ProjectsFolderResponse>;
  changeProjectsFolder(path: string): Promise<ProjectsFolderResponse>;
  listProjects(): Promise<ProjectsResponse>;
  listRefs(repoId: string): Promise<RefsResponse>;
  openReview(target: OpenReviewBody): Promise<LoadedReviewResponse>;
  refreshReview(reviewId: string): Promise<LoadedReviewResponse>;
  getChangedFiles(reviewId: string, query: ChangedFilesQuery): Promise<ChangedFilesResponse>;
  getFileDiff(reviewId: string, query: FileDiffQuery): Promise<FileDiffResponse>;
  setViewed(reviewId: string, file: SetViewedBody): Promise<ReviewResponse>;
  addComment(reviewId: string, comment: AddCommentBody): Promise<ReviewResponse>;
  editComment(reviewId: string, commentId: string, body: string): Promise<ReviewResponse>;
  deleteComment(reviewId: string, commentId: string): Promise<ReviewResponse>;
  sendReview(reviewId: string, round: SendReviewBody): Promise<ReviewResponse>;
  exportForAgent(reviewId: string): Promise<string>;
}
