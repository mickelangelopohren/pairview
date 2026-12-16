import type { ProjectsResponse } from '@pairview/shared';
import { useEffect, useState, type ReactElement, type SyntheticEvent } from 'react';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import { listBranchOptions, type BranchOptions } from './branch-options.js';
import { labelProject } from './label-project.js';
import { SelectField } from './select-field.js';
import { sortProjects } from './sort-projects.js';
import type { Target } from './target.js';

interface BranchFormProps {
  readonly projects: ProjectsResponse;
  readonly onStart: (target: Target) => void;
}

export function BranchForm({ projects, onStart }: BranchFormProps): ReactElement {
  const client = useClient();
  const sortedProjects = sortProjects(projects);
  const [repoId, setRepoId] = useState(sortedProjects[0]?.repoId ?? '');
  const [branches, setBranches] = useState<BranchOptions | null>(null);
  const [headRef, setHeadRef] = useState('');
  const [baseRef, setBaseRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;

    async function loadBranches(): Promise<void> {
      const refs = await client.listRefs(repoId);

      if (!isCurrent) return;

      const options = listBranchOptions(refs);
      setBranches(options);
      setHeadRef(options.heads[0] ?? '');
      setBaseRef(options.bases[0] ?? '');
    }

    setBranches(null);
    setError(null);
    loadBranches().catch((reason: unknown) => {
      if (isCurrent) setError(describeError(reason));
    });

    return () => {
      isCurrent = false;
    };
  }, [client, repoId]);

  function start(event: SyntheticEvent): void {
    event.preventDefault();
    const project = projects.find((candidate) => candidate.repoId === repoId);

    if (project !== undefined) onStart({ repoId, baseRef, headRef, projectName: project.name });
  }

  function nameBranch(branch: string): string {
    return branch === branches?.currentHead ? `${branch} (current)` : branch;
  }

  return (
    <form className="branch-form" onSubmit={start}>
      <SelectField
        label="Project"
        value={repoId}
        options={sortedProjects.map((project) => ({
          value: project.repoId,
          label: labelProject(project, projects),
        }))}
        onChange={setRepoId}
      />
      <SelectField
        label="Compare with"
        value={headRef}
        options={(branches?.heads ?? []).map((value) => ({ value, label: nameBranch(value) }))}
        onChange={setHeadRef}
      />
      <SelectField
        label="Compare to"
        value={baseRef}
        options={(branches?.bases ?? []).map((value) => ({ value, label: value }))}
        onChange={setBaseRef}
      />
      {error !== null && <p className="error">{error}</p>}
      <button type="submit" className="primary" disabled={baseRef === '' || branches === null}>
        Start review
      </button>
    </form>
  );
}
