import type { Project } from '@pairview/core';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { isAccessDenied, isMissingFile } from './errors.js';
import { findDefaultBase, type DefaultBase } from './find-default-base.js';
import { disableFilters } from './git-filters.js';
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

interface LastCommit {
  readonly id: string;
  readonly committedAt: number;
}

// Asking git for the changed files is much faster than checking every file of a large project.
export async function readProjectActivity(repoPath: string): Promise<ProjectActivity> {
  const [lastCommit, base, uncommittedPaths] = await Promise.all([
    readLastCommit(repoPath),
    findDefaultBase(repoPath),
    listUncommittedPaths(repoPath),
  ]);
  const editTimes = await Promise.all(uncommittedPaths.map(readEditTime));
  const committedAt = lastCommit?.committedAt ?? 0;
  const latest = editTimes.reduce((newest, time) => Math.max(newest, time), committedAt);
  const lastEditedAt = latest === 0 ? null : new Date(latest);

  if (uncommittedPaths.length > 0) return { lastEditedAt, hasChanges: true };

  const hasChanges = await hasCommitsToReview(repoPath, lastCommit, base);

  return { lastEditedAt, hasChanges };
}

async function readLastCommit(repoPath: string): Promise<LastCommit | null> {
  // Checking signatures would run a program the project chose.
  const args = ['log', '-1', '--no-show-signature', '--format=%H %ct'];
  const output = await tryGitText(repoPath, args);

  if (output === null) return null;

  const [id = '', seconds = '0'] = output.split(' ');

  return { id, committedAt: Number(seconds) * MS_PER_SECOND };
}

async function listUncommittedPaths(repoPath: string): Promise<readonly string[]> {
  const config = await disableFilters(repoPath);
  const output = await tryGitText(repoPath, STATUS_ARGS, { config });
  const entries = output?.split('\0').filter((entry) => entry !== '') ?? [];

  return entries.map((entry) => join(repoPath, entry.slice(STATUS_PREFIX_LENGTH)));
}

// Compared with the base a new review suggests. Most projects are exactly on it, and need no
// further git command.
async function hasCommitsToReview(
  repoPath: string,
  lastCommit: LastCommit | null,
  base: DefaultBase | null,
): Promise<boolean> {
  if (lastCommit === null || base === null || lastCommit.id === base.commit) return false;

  const range = `${base.commit}..${lastCommit.id}`;
  const newCommit = await tryGitText(repoPath, ['rev-list', '--max-count=1', range, '--']);

  return newCommit !== null && newCommit !== '';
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
