import {
  succeed,
  type ListProjects,
  type Project,
  type Result,
  type RootNotFound,
} from '@pairview/core';
import type { ProjectSummary } from '@pairview/shared';
import { createHash } from 'node:crypto';
import type { RootFolder } from './root-folder.js';

// Issues the ids that clients use instead of paths, so only projects inside the root can be opened.
export class ProjectRegistry {
  private readonly pathsById = new Map<string, string>();

  constructor(
    private readonly rootFolder: RootFolder,
    private readonly listProjects: ListProjects,
  ) {}

  async list(): Promise<Result<readonly ProjectSummary[], RootNotFound>> {
    const projects = await this.listProjects(this.rootFolder.path);

    if (!projects.ok) return projects;

    const summaries = projects.value.map(summarizeProject);

    // Forgets the projects of a previous root.
    this.pathsById.clear();

    for (const { repoId, path } of summaries) this.pathsById.set(repoId, path);

    return succeed(summaries);
  }

  // After a restart, a page that is still open sends ids from before anything was listed.
  async findPath(repoId: string): Promise<string | null> {
    if (!this.pathsById.has(repoId)) await this.list();

    return this.pathsById.get(repoId) ?? null;
  }
}

function summarizeProject({ name, path }: Project): ProjectSummary {
  const repoId = createHash('sha256').update(path).digest('base64url');

  return { repoId, name, path };
}
