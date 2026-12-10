import type {
  ChangedFiles,
  CommitFiles,
  CompareError,
  FileVersion,
  GitPort,
  Project,
  ProjectRefs,
  RepoNotFound,
  Result,
  ReviewTarget,
  RootNotFound,
} from '@pairview/core';
import { findProjects } from './find-projects.js';
import { listRefs } from './list-refs.js';
import { readChangedFiles } from './read-changed-files.js';
import { readFilesAtCommit } from './read-files-at-commit.js';
import { findRepoRoot } from './repository.js';

export class GitCli implements GitPort {
  findProjects(rootDir: string): Promise<Result<readonly Project[], RootNotFound>> {
    return findProjects(rootDir);
  }

  listRefs(repoPath: string): Promise<Result<ProjectRefs, RepoNotFound>> {
    return listRefs(repoPath);
  }

  readChangedFiles(target: ReviewTarget): Promise<Result<ChangedFiles, CompareError>> {
    return readChangedFiles(target);
  }

  readFilesAtCommit(files: CommitFiles): Promise<ReadonlyMap<string, FileVersion>> {
    return readFilesAtCommit(files);
  }

  // Not part of GitPort: only shells need it, to turn a working folder into a project path.
  findRepoRoot(folder: string): Promise<Result<string, RepoNotFound>> {
    return findRepoRoot(folder);
  }
}
