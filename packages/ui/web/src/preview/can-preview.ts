import { findImageType } from './image-type.js';

const MARKDOWN_FILE = /\.(md|markdown)$/i;
const SVG_FILE = /\.svg$/i;

// Other images have no code, so Diff and File show the image itself.
export function canPreview(path: string): boolean {
  return MARKDOWN_FILE.test(path) || SVG_FILE.test(path);
}

export function isImage(path: string): boolean {
  return findImageType(path) !== null;
}
