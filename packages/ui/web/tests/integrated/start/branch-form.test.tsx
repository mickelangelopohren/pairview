import type { ProjectsResponse, RefsResponse } from '@pairview/shared';
import { describe, expect, it, vi } from 'vitest';
import type { RenderResult } from 'vitest-browser-react';
import { ClientError } from '../../../src/client/client-error.js';
import { BranchForm } from '../../../src/start/branch-form.js';
import type { Target } from '../../../src/start/target.js';
import { createFakeClient } from '../../support/fakes/fake-review-client.js';
import {
  BLOG_REFS,
  EMPTY_REFS,
  PROJECTS,
  SHOP_REFS,
} from '../../support/fixtures/project-fixtures.js';
import { renderWithClient } from '../../support/helpers/render-with-client.js';

type ListRefs = (repoId: string) => Promise<RefsResponse>;

const listRefs: ListRefs = (repoId) => {
  return Promise.resolve(repoId === 'shop-id' ? SHOP_REFS : BLOG_REFS);
};

function renderForm(
  list: ListRefs = listRefs,
  onStart: (target: Target) => void = vi.fn(),
  projects: ProjectsResponse = PROJECTS,
): Promise<RenderResult> {
  const client = createFakeClient({ listRefs: list });

  return renderWithClient(<BranchForm projects={projects} onStart={onStart} />, client);
}

describe('BranchForm', () => {
  it('suggests the current branch and the default base', async () => {
    const screen = await renderForm();

    await expect
      .element(screen.getByRole('combobox', { name: 'Project', exact: true }))
      .toHaveValue('shop-id');
    await expect
      .element(screen.getByRole('combobox', { name: 'Compare with', exact: true }))
      .toHaveValue('feature/cart');
    await expect
      .element(screen.getByRole('combobox', { name: 'Compare to', exact: true }))
      .toHaveValue('origin/main');
    await expect
      .element(screen.getByRole('option', { name: 'feature/cart (current)' }))
      .toBeInTheDocument();
  });

  it('lists the project most likely being worked on first, and suggests it', async () => {
    const [shop, blog] = PROJECTS;
    const projects = [shop, { ...blog, hasChanges: true }];
    const screen = await renderForm(listRefs, vi.fn(), projects);

    const select = screen.getByRole('combobox', { name: 'Project', exact: true });
    await expect.element(select).toHaveValue('blog-id');
    await expect.element(select).toHaveTextContent('blogshop');
    await expect
      .element(screen.getByRole('combobox', { name: 'Compare with', exact: true }))
      .toHaveValue('draft');
  });

  it('shows the parent folder of projects with the same name', async () => {
    const [shop, blog] = PROJECTS;
    const projects = [
      { ...shop, name: 'api', path: '/projects/shop/api' },
      { ...blog, name: 'api', path: '/projects/blog/api' },
    ];
    const screen = await renderForm(listRefs, vi.fn(), projects);

    await expect.element(screen.getByRole('option', { name: 'shop/api' })).toBeInTheDocument();
    await expect.element(screen.getByRole('option', { name: 'blog/api' })).toBeInTheDocument();
  });

  it('starts the review that was chosen', async () => {
    const onStart = vi.fn();
    const screen = await renderForm(listRefs, onStart);

    await screen.getByRole('combobox', { name: 'Compare with', exact: true }).selectOptions('main');
    await screen
      .getByRole('combobox', { name: 'Compare to', exact: true })
      .selectOptions('feature/cart');
    await screen.getByRole('button', { name: 'Start review' }).click();

    expect(onStart).toHaveBeenCalledExactlyOnceWith({
      repoId: 'shop-id',
      projectName: 'shop',
      headRef: 'main',
      baseRef: 'feature/cart',
    });
  });

  it("shows the other project's branches when it is chosen", async () => {
    const screen = await renderForm();

    await screen.getByRole('combobox', { name: 'Project', exact: true }).selectOptions('blog');

    await expect
      .element(screen.getByRole('combobox', { name: 'Compare with', exact: true }))
      .toHaveValue('draft');
    await expect
      .element(screen.getByRole('combobox', { name: 'Compare to', exact: true }))
      .toHaveValue('trunk');
  });

  it('ignores branches that arrive after another project was chosen', async () => {
    const shopRefs = Promise.withResolvers<RefsResponse>();
    const list: ListRefs = (repoId) => {
      return repoId === 'shop-id' ? shopRefs.promise : Promise.resolve(BLOG_REFS);
    };
    const screen = await renderForm(list);

    await screen.getByRole('combobox', { name: 'Project', exact: true }).selectOptions('blog');
    await expect
      .element(screen.getByRole('combobox', { name: 'Compare to', exact: true }))
      .toHaveValue('trunk');
    shopRefs.resolve(SHOP_REFS);
    await shopRefs.promise;

    await expect
      .element(screen.getByRole('combobox', { name: 'Compare to', exact: true }))
      .toHaveValue('trunk');
  });

  it('cannot start before the branches arrive', async () => {
    const { promise } = Promise.withResolvers<RefsResponse>();
    const screen = await renderForm(() => promise);

    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeDisabled();
  });

  it('cannot start in a project without branches', async () => {
    const screen = await renderForm(() => Promise.resolve(EMPTY_REFS));

    await expect
      .element(screen.getByRole('combobox', { name: 'Compare with', exact: true }))
      .toHaveValue('HEAD');
    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeDisabled();
  });

  it('says why the branches could not be listed', async () => {
    const screen = await renderForm(() => Promise.reject(new ClientError('Not a git project.')));

    await expect.element(screen.getByText('Not a git project.')).toBeVisible();
    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeDisabled();
  });

  it('clears the error when another project works', async () => {
    const list: ListRefs = (repoId) => {
      if (repoId === 'shop-id') return Promise.reject(new ClientError('Not a git project.'));

      return Promise.resolve(BLOG_REFS);
    };
    const screen = await renderForm(list);
    await expect.element(screen.getByText('Not a git project.')).toBeVisible();

    await screen.getByRole('combobox', { name: 'Project', exact: true }).selectOptions('blog');

    await expect.element(screen.getByText('Not a git project.')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'Start review' })).toBeEnabled();
  });
});
