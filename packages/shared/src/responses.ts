import type {
  FileContent,
  FileDiff,
  FileSummary,
  ProjectRefs,
  Review,
  Snapshot,
} from '@pairview/core';

// JSON has no dates, so they arrive as text.
export type Json<Value> = Value extends Date
  ? string
  : Value extends object
    ? { [Key in keyof Value]: Json<Value[Key]> }
    : Value;

export interface ProjectsFolderResponse {
  readonly path: string;
}

export interface SettingsResponse {
  readonly askBeforeEnding: boolean;
  readonly askBeforeEndingWithUnsentComments: boolean;
}

// Closing when Pairview was started for reviews and none is active: it stops in a few seconds.
export interface StatusResponse {
  readonly closing: boolean;
}

export interface ProjectSummary {
  readonly repoId: string;
  readonly name: string;
  readonly path: string;
  readonly lastEditedAt: Date | null;
  readonly hasChanges: boolean;
}

export interface LoadedReviewSummary {
  readonly review: Review;
  // The files stay on the server, since together they can be very large.
  readonly snapshot: Pick<Snapshot, 'id' | 'takenAt'>;
}

// What the web app needs to open a review it was linked to.
export interface ReviewTargetResponse {
  readonly repoId: string;
  readonly projectName: string;
  readonly baseRef: string;
  readonly headRef: string;
}

// The message is empty when the project has no approval, or the last one had no message.
export interface LastApprovalResponse {
  readonly message: string;
}

// Each version in base64, or null when there is none to show.
export interface FileBytesResponse {
  readonly oldBytes: string | null;
  readonly newBytes: string | null;
}

export interface ExportResponse {
  readonly markdown: string;
}

export interface ErrorResponse {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly ErrorDetail[];
}

export interface ErrorDetail {
  readonly field: string;
  readonly message: string;
}

export type ProjectsResponse = Json<readonly ProjectSummary[]>;
export type RefsResponse = Json<ProjectRefs>;
export type ReviewResponse = Json<Review>;
export type LoadedReviewResponse = Json<LoadedReviewSummary>;
export type ChangedFilesResponse = Json<readonly FileSummary[]>;
export type FileDiffResponse = Json<FileDiff>;
export type FileContentResponse = Json<FileContent>;
