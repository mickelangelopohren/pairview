import { projectParams } from '@pairview/shared';
import type { FastifyInstance } from 'fastify';
import type { ProjectRegistry } from '../project-registry.js';
import type { UseCases } from '../use-cases.js';
import { findRepoPath } from './find-repo-path.js';
import { parseRequest } from './parse-request.js';
import { unwrap } from './use-case-errors.js';

export function registerProjectRoutes(
  api: FastifyInstance,
  projects: ProjectRegistry,
  { listRefs }: UseCases,
): void {
  api.get('/projects', async () => {
    const result = await projects.list();

    return unwrap(result);
  });

  api.get('/projects/:repoId/refs', async (request) => {
    const { repoId } = parseRequest(projectParams, request.params);
    const repoPath = await findRepoPath(projects, repoId);
    const result = await listRefs(repoPath);

    return unwrap(result);
  });
}
