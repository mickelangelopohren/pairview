import { projectParams } from '@pairview/shared';
import type { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import { findRepoPath } from './find-repo-path.js';
import type { Api } from './api.js';
import { unwrap } from './use-case-errors.js';

export function registerProjectRoutes(
  api: Api,
  projects: ProjectRegistry,
  { listRefs }: UseCases,
): void {
  api.get('/projects', async () => {
    const result = await projects.list();

    return unwrap(result);
  });

  api.get('/projects/:repoId/refs', { schema: { params: projectParams } }, async (request) => {
    const { repoId } = request.params;
    const repoPath = await findRepoPath(projects, repoId);
    const result = await listRefs(repoPath);

    return unwrap(result);
  });
}
