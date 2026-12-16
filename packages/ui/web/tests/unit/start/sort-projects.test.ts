import type { ProjectsResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { sortProjects } from '../../../src/start/sort-projects.js';

type Project = ProjectsResponse[number];

function createProject(name: string, values: Partial<Project> = {}): Project {
  const path = `/projects/${name}`;

  return { repoId: `${name}-id`, name, path, lastEditedAt: null, hasChanges: false, ...values };
}

function listNames(projects: ProjectsResponse): readonly string[] {
  return projects.map((project) => project.name);
}

describe('sortProjects', () => {
  it('puts the project edited last first, and unknown times last', () => {
    const projects = [
      createProject('empty'),
      createProject('blog', { lastEditedAt: '2026-12-01T10:00:00.000Z' }),
      createProject('shop', { lastEditedAt: '2026-12-03T10:00:00.000Z' }),
      createProject('tasks', { lastEditedAt: '2026-12-02T10:00:00.000Z' }),
    ];

    expect(listNames(sortProjects(projects))).toEqual(['shop', 'tasks', 'blog', 'empty']);
  });

  it('puts projects with changes to review before newer ones without', () => {
    const projects = [
      createProject('notes', { lastEditedAt: '2026-12-04T10:00:00.000Z' }),
      createProject('blog', { lastEditedAt: '2026-12-01T10:00:00.000Z', hasChanges: true }),
      createProject('shop', { lastEditedAt: '2026-12-03T10:00:00.000Z', hasChanges: true }),
    ];

    expect(listNames(sortProjects(projects))).toEqual(['shop', 'blog', 'notes']);
  });

  it('keeps the order of projects that are equal', () => {
    const projects = [createProject('shop'), createProject('blog')];

    expect(listNames(sortProjects(projects))).toEqual(['shop', 'blog']);
  });
});
