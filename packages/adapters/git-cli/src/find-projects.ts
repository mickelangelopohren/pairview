import { fail, succeed, type Project, type Result, type RootNotFound } from '@pairview/core';
import type { Dirent } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { isAccessDenied, isMissingFile } from './errors.js';

const MAX_DEPTH = 4;
const SKIPPED_FOLDERS = new Set(['node_modules']);

export async function findProjects(
  rootDir: string,
): Promise<Result<readonly Project[], RootNotFound>> {
  const rootPath = resolve(rootDir);
  const entries = await listEntries(rootPath);

  if (entries === null) return fail('root-not-found');

  const projects = await findProjectsIn(rootPath, entries, MAX_DEPTH);

  return succeed(projects);
}

async function findProjectsIn(
  path: string,
  entries: readonly Dirent[],
  remainingDepth: number,
): Promise<readonly Project[]> {
  const isProject = entries.some((entry) => entry.name === '.git');

  if (isProject) return [{ name: basename(path), path }];
  if (remainingDepth === 0) return [];

  const folders = entries.filter(isSearchable).map((entry) => join(path, entry.name));
  folders.sort();

  const projects: Project[] = [];

  for (const folder of folders) {
    const folderEntries = (await listEntries(folder)) ?? [];
    const folderProjects = await findProjectsIn(folder, folderEntries, remainingDepth - 1);
    projects.push(...folderProjects);
  }

  return projects;
}

function isSearchable(entry: Dirent): boolean {
  const isHidden = entry.name.startsWith('.');

  return entry.isDirectory() && !isHidden && !SKIPPED_FOLDERS.has(entry.name);
}

async function listEntries(path: string): Promise<readonly Dirent[] | null> {
  try {
    return await readdir(path, { withFileTypes: true });
  } catch (error) {
    if (isMissingFile(error) || isAccessDenied(error)) return null;

    throw error;
  }
}
