import type {
  AddCommentBody,
  ChangedFilesQuery,
  ChangeSettingsBody,
  ChangedFilesResponse,
  EndReviewBody,
  FileDiffQuery,
  FileDiffResponse,
  LoadedReviewResponse,
  OpenReviewBody,
  ProjectsFolderResponse,
  ProjectsResponse,
  RefsResponse,
  ReviewTargetResponse,
  ReviewResponse,
  SendReviewBody,
  SetViewedBody,
  SettingsResponse,
  StatusResponse,
} from '@pairview/shared';

// Every method rejects with a ClientError when the backend refuses the request.
export interface ReviewClient {
  getProjectsFolder(): Promise<ProjectsFolderResponse>;
  changeProjectsFolder(path: string): Promise<ProjectsFolderResponse>;
  getSettings(): Promise<SettingsResponse>;
  changeSettings(changes: ChangeSettingsBody): Promise<SettingsResponse>;
  getStatus(): Promise<StatusResponse>;
  listProjects(): Promise<ProjectsResponse>;
  listRefs(repoId: string): Promise<RefsResponse>;
  findReviewTarget(reviewId: string): Promise<ReviewTargetResponse>;
  openReview(target: OpenReviewBody): Promise<LoadedReviewResponse>;
  refreshReview(reviewId: string): Promise<LoadedReviewResponse>;
  getChangedFiles(reviewId: string, query: ChangedFilesQuery): Promise<ChangedFilesResponse>;
  getFileDiff(reviewId: string, query: FileDiffQuery): Promise<FileDiffResponse>;
  setViewed(reviewId: string, file: SetViewedBody): Promise<ReviewResponse>;
  addComment(reviewId: string, comment: AddCommentBody): Promise<ReviewResponse>;
  editComment(reviewId: string, commentId: string, body: string): Promise<ReviewResponse>;
  deleteComment(reviewId: string, commentId: string): Promise<ReviewResponse>;
  sendReview(reviewId: string, round: SendReviewBody): Promise<ReviewResponse>;
  endReview(reviewId: string, ending: EndReviewBody): Promise<ReviewResponse>;
  exportForAgent(reviewId: string): Promise<string>;
}
