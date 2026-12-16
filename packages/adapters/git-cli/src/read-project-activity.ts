import type { Project } from '@pairview/core';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { isAccessDenied, isMissingFile } from './errors.js';
import { disableFilters } from './git-filters.js';
import { listRefs } from './list-refs.js';
import { tryGitText } from './run-git.js';

const MS_PER_SECOND = 1000;
// Two letters and a space come before each path.
const STATUS_PREFIX_LENGTH = 3;
const STATUS_ARGS = Object.freeze([
  'status',
  '--porcelain',
  '-z',
  '--no-renames',
  '--untracked-files=all',
  '--ignore-submodules=all',
]);

export type ProjectActivity = Pick<Project, 'lastEditedAt' | 'hasChanges'>;

// Asking git for the changed files is much faster than checking every file of a large project.
export async function readProjectActivity(repoPath: string): Promise<ProjectActivity> {
  const [committedAt, uncommittedPaths, hasNewCommits] = await Promise.all([
    findLastCommitTime(repoPath),
    listUncommittedPaths(repoPath),
    hasCommitsToReview(repoPath),
  ]);
  const editTimes = await Promise.all(uncommittedPaths.map(readEditTime));
  const latest = editTimes.reduce((newest, time) => Math.max(newest, time), committedAt);

  return {
    lastEditedAt: latest === 0 ? null : new Date(latest),
    hasChanges: uncommittedPaths.length > 0 || hasNewCommits,
  };
}

async function findLastCommitTime(repoPath: string): Promise<number> {
  const seconds = await tryGitText(repoPath, ['log', '-1', '--format=%ct']);

  return Number(seconds ?? 0) * MS_PER_SECOND;
}

async function listUncommittedPaths(repoPath: string): Promise<readonly string[]> {
  const config = await disableFilters(repoPath);
  const output = await tryGitText(repoPath, STATUS_ARGS, { config });
  const entries = output?.split('\0').filter((entry) => entry !== '') ?? [];

  return entries.map((entry) => join(repoPath, entry.slice(STATUS_PREFIX_LENGTH)));
}

// Compared with the base a new review suggests.
async function hasCommitsToReview(repoPath: string): Promise<boolean> {
  const refs = await listRefs(repoPath);

  if (!refs.ok || refs.value.defaultBase === null) return false;

  const range = `${refs.value.defaultBase}..HEAD`;
  const commit = await tryGitText(repoPath, [
    'rev-list',
    '--max-count=1',
    '--end-of-options',
    range,
    '--',
  ]);

  return commit !== null && commit !== '';
}

// A deleted file has no time left to read.
async function readEditTime(path: string): Promise<number> {
  try {
    const { mtimeMs } = await lstat(path);

    return mtimeMs;
  } catch (error) {
    if (isMissingFile(error) || isAccessDenied(error)) return 0;

    throw error;
  }
}
