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
  StoredFile,
  TextEncoding,
} from '@pairview/core';
import { findEncoding } from './find-encoding.js';
import { findProjects } from './find-projects.js';
import { listRefs } from './list-refs.js';
import { readBytes } from './read-bytes.js';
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

  readBytes(file: StoredFile): Promise<Uint8Array | null> {
    return readBytes(file);
  }

  findEncoding(version: FileVersion): TextEncoding | null {
    return findEncoding(version);
  }

  // Not part of GitPort: only shells need it, to turn a working folder into a project path.
  findRepoRoot(folder: string): Promise<Result<string, RepoNotFound>> {
    return findRepoRoot(folder);
  }
}
