import { useState, type ReactElement, type SyntheticEvent } from 'react';
import { describeError } from '../common/describe-error.js';

interface FolderPickerProps {
  readonly folder: string;
  readonly onChange: (folder: string) => Promise<void>;
}

export function FolderPicker({ folder, onChange }: FolderPickerProps): ReactElement {
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function close(): void {
    setNewFolder(null);
    setError(null);
  }

  async function submit(path: string): Promise<void> {
    try {
      await onChange(path);
      close();
    } catch (reason) {
      const message = describeError(reason);
      setError(message);
    }
  }

  if (newFolder === null) {
    return (
      <div className="folder-picker">
        <span>Scanning {folder}</span>
        <button
          type="button"
          onClick={() => {
            setNewFolder(folder);
          }}
        >
          Change folder
        </button>
      </div>
    );
  }

  return (
    <form
      className="folder-form"
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault();
        void submit(newFolder);
      }}
    >
      <label className="field">
        Folder with your projects
        <input
          autoFocus
          required
          value={newFolder}
          onChange={(event) => {
            setNewFolder(event.target.value);
          }}
        />
      </label>
      {error !== null && <p className="error">{error}</p>}
      <div className="actions">
        <button type="submit">Use this folder</button>
        <button type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
