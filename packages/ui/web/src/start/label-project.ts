import type { ProjectsResponse } from '@pairview/shared';

type Project = ProjectsResponse[number];

// The folder name, with as many parent folders before it as needed to tell it from the others.
export function labelProject(project: Project, projects: ProjectsResponse): string {
  const folderCount = splitPath(project.path).length;

  for (let count = 1; count < folderCount; count += 1) {
    const label = takeLastFolders(project.path, count);
    const sameLabel = projects.filter(({ path }) => takeLastFolders(path, count) === label);

    if (sameLabel.length === 1) return label;
  }

  return project.path;
}

function takeLastFolders(path: string, count: number): string {
  return splitPath(path).slice(-count).join('/');
}

// Windows paths use backslashes.
function splitPath(path: string): readonly string[] {
  return path.split(/[\\/]/);
}
