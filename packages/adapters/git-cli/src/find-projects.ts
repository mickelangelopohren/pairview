import { fail, succeed, type Project, type Result, type RootNotFound } from '@pairview/core';
import type { Dirent } from 'node:fs';
import { readdir, realpath } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { isAccessDenied, isMissingFile } from './errors.js';
import { readProjectActivity } from './read-project-activity.js';

const MAX_DEPTH = 4;
// Each project starts a few git processes, so a folder with many must not start them all at once.
const PROJECTS_AT_ONCE = 8;
const SKIPPED_FOLDERS = new Set(['node_modules']);

export async function findProjects(
  rootDir: string,
): Promise<Result<readonly Project[], RootNotFound>> {
  const rootPath = await findRealPath(rootDir);

  if (rootPath === null) return fail('root-not-found');

  const entries = await listEntries(rootPath);

  if (entries === null) return fail('root-not-found');

  const paths = await findProjectPaths(rootPath, entries, MAX_DEPTH);
  const projects = await describeProjects(paths);

  return succeed(projects);
}

async function describeProjects(paths: readonly string[]): Promise<readonly Project[]> {
  const projects: Project[] = [];

  for (let start = 0; start < paths.length; start += PROJECTS_AT_ONCE) {
    const batch = paths.slice(start, start + PROJECTS_AT_ONCE);
    const described = await Promise.all(batch.map(describeProject));
    projects.push(...described);
  }

  return projects;
}

async function describeProject(path: string): Promise<Project> {
  const activity = await readProjectActivity(path);

  return { name: basename(path), path, ...activity };
}

async function findProjectPaths(
  path: string,
  entries: readonly Dirent[],
  remainingDepth: number,
): Promise<readonly string[]> {
  const isProject = entries.some((entry) => entry.name === '.git');

  if (isProject) return [path];
  if (remainingDepth === 0) return [];

  const folders = entries.filter(isSearchable).map((entry) => join(path, entry.name));
  folders.sort();

  const paths: string[] = [];

  for (const folder of folders) {
    const folderEntries = (await listEntries(folder)) ?? [];
    const folderPaths = await findProjectPaths(folder, folderEntries, remainingDepth - 1);
    paths.push(...folderPaths);
  }

  return paths;
}

function isSearchable(entry: Dirent): boolean {
  const isHidden = entry.name.startsWith('.');

  return entry.isDirectory() && !isHidden && !SKIPPED_FOLDERS.has(entry.name);
}

// The agent finds a project through git, which gives its real path. The page must give the same
// one, or the two would keep separate reviews of the project when the folder is reached through a
// link, or on Windows through a short name such as RUNNER~1.
async function findRealPath(path: string): Promise<string | null> {
  try {
    return await realpath(path);
  } catch (error) {
    if (isMissingFile(error) || isAccessDenied(error)) return null;

    throw error;
  }
}

async function listEntries(path: string): Promise<readonly Dirent[] | null> {
  try {
    return await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (isMissingFile(error) || isAccessDenied(error)) return null;

    throw error;
  }
}
