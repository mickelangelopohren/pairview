import type { ProjectsResponse } from '@pairview/shared';

type Project = ProjectsResponse[number];

// The project most likely being worked on first: those with changes to review, then the rest, each
// group newest edit first. Unknown times go last.
export function sortProjects(projects: ProjectsResponse): ProjectsResponse {
  return [...projects].sort(compareProjects);
}

function compareProjects(left: Project, right: Project): number {
  if (left.hasChanges !== right.hasChanges) return left.hasChanges ? -1 : 1;

  return readEditTime(right) - readEditTime(left);
}

function readEditTime({ lastEditedAt }: Project): number {
  return lastEditedAt === null ? 0 : Date.parse(lastEditedAt);
}
