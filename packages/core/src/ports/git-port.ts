import type { FileVersion } from '../domain/file-version.js';
import type { Project, ProjectRefs } from '../domain/project.js';
import type { Result } from '../domain/result.js';
import type { ReviewTarget } from '../domain/review.js';
import type { ChangedFiles } from '../domain/snapshot.js';
import type { TextEncoding } from '../domain/text-encoding.js';

export type RootNotFound = 'root-not-found';
export type RepoNotFound = 'repo-not-found';
export type CompareError =
  RepoNotFound | 'base-ref-not-found' | 'head-ref-not-found' | 'no-common-ancestor';

export interface CommitFiles {
  readonly repoPath: string;
  readonly commit: string;
  readonly paths: readonly string[];
}

export interface StoredFile {
  readonly repoPath: string;
  readonly path: string;
  readonly contentHash: string;
}

export interface GitPort {
  findProjects(rootDir: string): Promise<Result<readonly Project[], RootNotFound>>;
  listRefs(repoPath: string): Promise<Result<ProjectRefs, RepoNotFound>>;
  readChangedFiles(target: ReviewTarget): Promise<Result<ChangedFiles, CompareError>>;
  // Files that do not exist in the commit are left out of the map.
  readFilesAtCommit(files: CommitFiles): Promise<ReadonlyMap<string, FileVersion>>;
  // Null when this content is too large, or neither in the project's folder nor in git.
  readBytes(file: StoredFile): Promise<Uint8Array | null>;
  // Null when the version is not text.
  findEncoding(version: FileVersion): TextEncoding | null;
}
