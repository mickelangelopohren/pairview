import { changeFolderBody, type ProjectsFolderResponse } from '@pairview/shared';
import type { ProjectRegistry } from '../project-registry.js';
import type { RootFolder } from '../root-folder.js';
import { ApiError } from './api-error.js';
import type { Api } from './api.js';
import { HTTP_STATUS } from './http-status.js';
import { unwrap } from './use-case-errors.js';

export function registerFolderRoutes(
  api: Api,
  rootFolder: RootFolder,
  projects: ProjectRegistry,
): void {
  api.get('/projects-folder', (): ProjectsFolderResponse => ({ path: rootFolder.path }));

  api.put(
    '/projects-folder',
    { schema: { body: changeFolderBody } },
    async (request): Promise<ProjectsFolderResponse> => {
      const changed = rootFolder.change(request.body.path);

      if (!changed.ok) throw createFolderError();

      const listed = await projects.list();
      unwrap(listed);

      return { path: changed.value };
    },
  );
}

function createFolderError(): ApiError {
  return new ApiError(HTTP_STATUS.NOT_FOUND, {
    code: 'folder-not-found',
    message: 'This folder does not exist.',
  });
}
