import type { ChangedFilesResponse } from '@pairview/shared';
import { memo, useMemo, useState, type ReactElement } from 'react';
import { Icon } from '../common/icon.js';
import { buildTree, getFileName, type TreeFolder } from './build-tree.js';

type ChangedFile = ChangedFilesResponse[number];

interface TreeProps {
  readonly activePath: string | null;
  readonly onOpen: (path: string) => void;
}

interface FileTreeProps extends TreeProps {
  readonly files: ChangedFilesResponse;
}

interface FolderProps extends TreeProps {
  readonly folder: TreeFolder<ChangedFile>;
}

interface FileProps extends TreeProps {
  readonly file: ChangedFile;
}

const STATUS_LETTERS = Object.freeze({
  added: 'A',
  deleted: 'D',
  modified: 'M',
  unchanged: '',
});

export const FileTree = memo(function FileTree({ files, ...props }: FileTreeProps): ReactElement {
  const [search, setSearch] = useState('');
  const searchedName = search.trim().toLowerCase();
  const foundFiles = files.filter((file) => file.path.toLowerCase().includes(searchedName));
  const tree = useMemo(() => buildTree(foundFiles), [files, searchedName]);

  return (
    <>
      <div className="tree-search">
        <input
          type="search"
          value={search}
          placeholder="Search folders and files"
          aria-label="Search folders and files"
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
      </div>
      <div className="tree-scroll">
        {foundFiles.length === 0 && searchedName !== '' && (
          <p className="hint">No folder or file has this name.</p>
        )}
        {/* A new key opens every folder, so that closed ones cannot hide what was found. */}
        <ul className="tree" key={searchedName === '' ? 'all' : 'found'}>
          <FolderContent folder={tree} {...props} />
        </ul>
      </div>
    </>
  );
});

function FolderContent({ folder, ...props }: FolderProps): ReactElement {
  return (
    <>
      {folder.folders.map((subfolder) => (
        <FolderItem key={subfolder.name} folder={subfolder} {...props} />
      ))}
      {folder.files.map((file) => (
        <FileItem key={file.path} file={file} {...props} />
      ))}
    </>
  );
}

function FolderItem({ folder, ...props }: FolderProps): ReactElement {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <li>
      <button
        type="button"
        className="tree-folder"
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
        }}
      >
        <Icon name="chevron" />
        <svg className="icon-folder" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M1 3.5A1.5 1.5 0 0 1 2.5 2H6l1.500 2h6A1.5 1.5 0 0 1 15 5.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12.500z" />
        </svg>
        <span className="tree-name">{folder.name}</span>
      </button>
      {isOpen && (
        <ul>
          <FolderContent folder={folder} {...props} />
        </ul>
      )}
    </li>
  );
}

function FileItem({ file, activePath, onOpen }: FileProps): ReactElement {
  const { path, status, viewed } = file;

  return (
    <li>
      <button
        type="button"
        className={`tree-file status-${status}`}
        data-viewed={viewed}
        aria-current={path === activePath}
        title={path}
        onClick={() => {
          onOpen(path);
        }}
      >
        <Icon name="file" />
        <span className="tree-name">{getFileName(path)}</span>
        <b>
          {viewed && '✓ '}
          {STATUS_LETTERS[status]}
        </b>
      </button>
    </li>
  );
}
