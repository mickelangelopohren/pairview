const MARKDOWN_FILE = /\.(md|markdown)$/i;

export function canPreview(path: string): boolean {
  return MARKDOWN_FILE.test(path);
}
