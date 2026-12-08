import type { ProjectRegistry } from '../project-registry.js';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

export async function findRepoPath(projects: ProjectRegistry, repoId: string): Promise<string> {
  const repoPath = await projects.findPath(repoId);

  if (repoPath !== null) return repoPath;

  throw new ApiError(HTTP_STATUS.NOT_FOUND, {
    code: 'project-not-found',
    message: 'The project does not exist.',
  });
}
