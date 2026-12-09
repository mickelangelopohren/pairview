interface ViewableFile {
  readonly path: string;
  readonly viewed: boolean;
}

// Searches below the current file first, then from the top.
export function findNextUnviewed<File extends ViewableFile>(
  files: readonly File[],
  currentPath: string | null,
): File | null {
  const currentIndex = files.findIndex((file) => file.path === currentPath);
  const filesBelow = files.slice(currentIndex + 1);
  const filesAbove = files.slice(0, currentIndex + 1);
  const next = [...filesBelow, ...filesAbove].find((file) => !file.viewed);

  return next ?? null;
}
