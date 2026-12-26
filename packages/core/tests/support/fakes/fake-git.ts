import {
  fail,
  succeed,
  type ChangedFiles,
  type CommitFiles,
  type CompareError,
  type FileVersion,
  type GitPort,
  type Project,
  type ProjectRefs,
  type RepoNotFound,
  type Result,
  type ReviewTarget,
  type RootNotFound,
  type StoredFile,
  type TextEncoding,
} from '../../../src/index.js';

export class FakeGit implements GitPort {
  readonly comparedTargets: ReviewTarget[] = [];
  readonly projectsByRoot = new Map<string, readonly Project[]>();
  readonly refsByRepo = new Map<string, ProjectRefs>();
  readonly bytesByHash = new Map<string, Uint8Array>();
  readonly encodingsByHash = new Map<string, TextEncoding>();
  private readonly filesByCommit = new Map<string, ReadonlyMap<string, FileVersion>>();
  private changedFiles: Result<ChangedFiles, CompareError> = succeed({
    baseCommit: 'base-commit',
    files: [],
  });

  findProjects(rootDir: string): Promise<Result<readonly Project[], RootNotFound>> {
    const projects = this.projectsByRoot.get(rootDir);
    return Promise.resolve(projects === undefined ? fail('root-not-found') : succeed(projects));
  }

  listRefs(repoPath: string): Promise<Result<ProjectRefs, RepoNotFound>> {
    const refs = this.refsByRepo.get(repoPath);
    return Promise.resolve(refs === undefined ? fail('repo-not-found') : succeed(refs));
  }

  readChangedFiles(target: ReviewTarget): Promise<Result<ChangedFiles, CompareError>> {
    const { repoPath, baseRef, headRef } = target;
    this.comparedTargets.push({ repoPath, baseRef, headRef });
    return Promise.resolve(this.changedFiles);
  }

  readFilesAtCommit({ commit, paths }: CommitFiles): Promise<ReadonlyMap<string, FileVersion>> {
    const files = [...(this.filesByCommit.get(commit) ?? [])];
    const requestedFiles = files.filter(([path]) => paths.includes(path));
    return Promise.resolve(new Map(requestedFiles));
  }

  readBytes({ contentHash }: StoredFile): Promise<Uint8Array | null> {
    return Promise.resolve(this.bytesByHash.get(contentHash) ?? null);
  }

  findEncoding({ contentHash }: FileVersion): TextEncoding {
    return this.encodingsByHash.get(contentHash) ?? 'utf-8';
  }

  willReturn(changedFiles: ChangedFiles): void {
    this.changedFiles = succeed(changedFiles);
  }

  willFailWith(error: CompareError): void {
    this.changedFiles = fail(error);
  }

  hasCommit(commit: string, files: Readonly<Record<string, FileVersion>>): void {
    this.filesByCommit.set(commit, new Map(Object.entries(files)));
  }
}
