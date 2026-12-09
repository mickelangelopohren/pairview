import type { ProjectsResponse } from '@pairview/shared';
import { useEffect, useState, type ReactElement } from 'react';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import { BranchForm } from './branch-form.js';
import { FolderPicker } from './folder-picker.js';
import type { Target } from './target.js';

interface StartPageProps {
  readonly onStart: (target: Target) => void;
}

export function StartPage({ onStart }: StartPageProps): ReactElement {
  const client = useClient();
  const [folder, setFolder] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProjects().catch(showError);
  }, [client]);

  async function loadProjects(): Promise<void> {
    const { path } = await client.getProjectsFolder();
    setFolder(path);

    const foundProjects = await client.listProjects();
    setProjects(foundProjects);
  }

  async function changeFolder(path: string): Promise<void> {
    await client.changeProjectsFolder(path);
    setProjects(null);
    setError(null);
    await loadProjects().catch(showError);
  }

  function showError(reason: unknown): void {
    const message = describeError(reason);
    setError(message);
  }

  return (
    <div className="start">
      <h1>Start a review</h1>
      <div className="panel">
        {error !== null && <p className="error">{error}</p>}
        {folder !== null && <FolderPicker folder={folder} onChange={changeFolder} />}
        {projects === null && error === null && <p className="hint">Looking for projects…</p>}
        {projects?.length === 0 && <p className="hint">There are no git projects here.</p>}
        {projects !== null && projects.length > 0 && (
          <BranchForm key={folder} projects={projects} onStart={onStart} />
        )}
      </div>
    </div>
  );
}
