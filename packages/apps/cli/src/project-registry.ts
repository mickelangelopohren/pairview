import {
  succeed,
  type ListProjects,
  type Project,
  type Result,
  type RootNotFound,
} from '@pairview/core';
import type { ProjectSummary } from '@pairview/shared';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import type { RootFolder } from './root-folder.js';

export type ReviewedProject = Pick<ProjectSummary, 'repoId' | 'name'>;

// Issues the ids that clients use instead of paths, so only projects inside the root, or projects
// that already have a review, can be opened.
export class ProjectRegistry {
  private readonly pathsById = new Map<string, string>();
  // Kept when the root changes: an agent may start a review of a project outside the root.
  private readonly reviewedPathsById = new Map<string, string>();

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

  rememberReviewed(path: string): ReviewedProject {
    const repoId = createRepoId(path);

    this.reviewedPathsById.set(repoId, path);

    return { repoId, name: basename(path) };
  }

  // After a restart, a page that is still open sends ids from before anything was listed.
  async findPath(repoId: string): Promise<string | null> {
    const reviewedPath = this.reviewedPathsById.get(repoId);

    if (reviewedPath !== undefined) return reviewedPath;

    if (!this.pathsById.has(repoId)) await this.list();

    return this.pathsById.get(repoId) ?? null;
  }
}

function summarizeProject(project: Project): ProjectSummary {
  return { ...project, repoId: createRepoId(project.path) };
}

function createRepoId(path: string): string {
  return createHash('sha256').update(path).digest('base64url');
}
