import type { ProjectsResponse } from '@pairview/shared';
import { describe, expect, it } from 'vitest';
import { labelProject } from '../../../src/start/label-project.js';

function listLabels(...paths: readonly string[]): readonly string[] {
  const projects: ProjectsResponse = paths.map((path) => {
    return { repoId: path, name: 'any', path, lastEditedAt: null, hasChanges: false };
  });

  return projects.map((project) => labelProject(project, projects));
}

describe('labelProject', () => {
  it('is the folder name when no other project has it', () => {
    expect(listLabels('/work/shop', '/work/blog')).toEqual(['shop', 'blog']);
  });

  it('adds the parent folder only to the names that repeat', () => {
    const labels = listLabels('/work/client-a/api', '/work/client-b/api', '/work/shop');

    expect(labels).toEqual(['client-a/api', 'client-b/api', 'shop']);
  });

  it('adds more folders when the parents have the same name too', () => {
    const labels = listLabels('/work/client-a/apps/api', '/work/client-b/apps/api');

    expect(labels).toEqual(['client-a/apps/api', 'client-b/apps/api']);
  });

  it('tells a project from one nested deeper', () => {
    expect(listLabels('/work/api', '/work/old/api')).toEqual(['work/api', 'old/api']);
  });

  it('is the whole path when nothing shorter is unique', () => {
    expect(listLabels('/api', '/work/api')).toEqual(['/api', 'work/api']);
  });

  it('reads Windows paths', () => {
    const labels = listLabels('C:\\work\\client-a\\api', 'C:\\work\\client-b\\api');

    expect(labels).toEqual(['client-a/api', 'client-b/api']);
  });
});
