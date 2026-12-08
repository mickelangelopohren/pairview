import {
  fail,
  succeed,
  type ChangedFiles,
  type CompareError,
  type Result,
  type ReviewTarget,
  type SnapshotFile,
} from '@pairview/core';
import { disableFilters, findFilteredPaths } from './git-filters.js';
import { readFilesAtCommit } from './read-files-at-commit.js';
import { readWorkingFile, type WorkingFolder } from './read-working-file.js';
import { findCurrentBranch, findMergeBase, isRepository, resolveCommit } from './repository.js';
import type { GitConfig } from './git-environment.js';
import { runGit, runGitText, splitNul } from './run-git.js';

const DIFF_OPTIONS = Object.freeze([
  '-z',
  '--name-status',
  '--no-renames',
  '--no-ext-diff',
  '--ignore-submodules=all',
]);
const DELETED_STATUS = 'D';

interface WorkingPaths {
  readonly present: ReadonlySet<string>;
  readonly deleted: ReadonlySet<string>;
}

export async function readChangedFiles(
  target: ReviewTarget,
): Promise<Result<ChangedFiles, CompareError>> {
  const { repoPath, baseRef, headRef } = target;

  const exists = await isRepository(repoPath);

  if (!exists) return fail('repo-not-found');

  const baseRefCommit = await resolveCommit(repoPath, baseRef);

  if (baseRefCommit === null) return fail('base-ref-not-found');

  const headCommit = await resolveCommit(repoPath, headRef);

  if (headCommit === null) return fail('head-ref-not-found');

  const baseCommit = await findMergeBase(repoPath, baseRefCommit, headCommit);

  if (baseCommit === null) return fail('no-common-ancestor');

  const isCurrent = await isCurrentHead(repoPath, headRef);
  const files = isCurrent
    ? await readWorkingFiles(repoPath, baseCommit)
    : await readCommittedFiles(repoPath, baseCommit, headCommit);

  return succeed({ baseCommit, files });
}

async function isCurrentHead(repoPath: string, headRef: string): Promise<boolean> {
  if (headRef === 'HEAD') return true;

  const currentBranch = await findCurrentBranch(repoPath);

  return headRef === currentBranch;
}

async function readCommittedFiles(
  repoPath: string,
  baseCommit: string,
  headCommit: string,
): Promise<readonly SnapshotFile[]> {
  const output = await runGit(repoPath, [
    'diff-tree',
    '-r',
    ...DIFF_OPTIONS,
    baseCommit,
    headCommit,
  ]);
  const paths = [...parseStatuses(output).keys()];
  const versions = await readFilesAtCommit({ repoPath, commit: headCommit, paths });

  return paths.map((path) => ({ path, version: versions.get(path) ?? null }));
}

async function readWorkingFiles(
  repoPath: string,
  baseCommit: string,
): Promise<readonly SnapshotFile[]> {
  const config = await disableFilters(repoPath);
  const { present, deleted } = await listWorkingPaths(repoPath, baseCommit, config);
  const folder = await openWorkingFolder(repoPath, config, [...present]);

  const files: SnapshotFile[] = [...deleted].map((path) => ({ path, version: null }));

  for (const path of present) {
    const version = await readWorkingFile(folder, path);
    files.push({ path, version });
  }

  return files;
}

// A file removed from git but kept on disk is read only when git lists it as untracked. Otherwise
// it is ignored, like a .env file committed by mistake, and must not be read.
async function listWorkingPaths(
  repoPath: string,
  baseCommit: string,
  config: GitConfig,
): Promise<WorkingPaths> {
  const statuses = await listStatuses(repoPath, baseCommit, config);
  const untracked = await listUntracked(repoPath);
  const tracked = [...statuses.keys()];
  const changed = tracked.filter((path) => statuses.get(path) !== DELETED_STATUS);
  const present = new Set([...changed, ...untracked]);
  const deleted = new Set(tracked.filter((path) => !present.has(path)));

  return { present, deleted };
}

async function listStatuses(
  repoPath: string,
  baseCommit: string,
  config: GitConfig,
): Promise<ReadonlyMap<string, string>> {
  const output = await runGit(repoPath, ['diff', ...DIFF_OPTIONS, baseCommit], { config });

  return parseStatuses(output);
}

async function listUntracked(repoPath: string): Promise<readonly string[]> {
  const output = await runGit(repoPath, ['ls-files', '-z', '--others', '--exclude-standard']);
  const paths = splitNul(output);

  return paths.filter((path) => !isNestedRepository(path));
}

function isNestedRepository(untrackedPath: string): boolean {
  return untrackedPath.endsWith('/');
}

async function openWorkingFolder(
  repoPath: string,
  config: GitConfig,
  paths: readonly string[],
): Promise<WorkingFolder> {
  const hashAlgorithm = await runGitText(repoPath, ['rev-parse', '--show-object-format']);
  const filteredPaths = await findFilteredPaths(repoPath, paths);

  return { repoPath, hashAlgorithm, config, filteredPaths };
}

function parseStatuses(output: Buffer): ReadonlyMap<string, string> {
  const fields = splitNul(output);

  const statuses = new Map<string, string>();

  for (let index = 0; index < fields.length; index += 2) {
    const status = fields[index] ?? '';
    const path = fields[index + 1] ?? '';
    statuses.set(path, status);
  }

  return statuses;
}
