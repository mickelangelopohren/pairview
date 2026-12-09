export interface TreeFolder<File> {
  readonly name: string;
  readonly folders: readonly TreeFolder<File>[];
  readonly files: readonly File[];
}

interface WithPath {
  readonly path: string;
}

export function buildTree<File extends WithPath>(files: readonly File[]): TreeFolder<File> {
  return buildFolder('', files, 0);
}

// The order of the tree: folders first, then files, each by name.
export function sortLikeTree<File extends WithPath>(files: readonly File[]): readonly File[] {
  const tree = buildTree(files);

  return listFiles(tree);
}

export function getFileName(path: string): string {
  return path.split('/').at(-1) ?? path;
}

function buildFolder<File extends WithPath>(
  name: string,
  files: readonly File[],
  depth: number,
): TreeFolder<File> {
  const filesByFolder = Map.groupBy(files, (file) => getFolderName(file.path, depth));
  const ownFiles = filesByFolder.get(null) ?? [];
  const folders: TreeFolder<File>[] = [];

  for (const [folderName, folderFiles] of filesByFolder) {
    if (folderName !== null) folders.push(buildFolder(folderName, folderFiles, depth + 1));
  }

  return {
    name,
    folders: folders.sort((first, second) => first.name.localeCompare(second.name)),
    files: ownFiles.sort((first, second) => first.path.localeCompare(second.path)),
  };
}

function getFolderName(path: string, depth: number): string | null {
  const folderNames = path.split('/').slice(0, -1);

  return folderNames[depth] ?? null;
}

function listFiles<File>({ folders, files }: TreeFolder<File>): readonly File[] {
  return [...folders.flatMap((folder) => listFiles(folder)), ...files];
}
