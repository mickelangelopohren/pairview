import { findImageType } from './image-type.js';

const MARKDOWN_FILE = /\.(md|markdown)$/i;
const SVG_FILE = /\.svg$/i;
const PDF_FILE = /\.pdf$/i;

export function canPreview(path: string): boolean {
  return MARKDOWN_FILE.test(path) || SVG_FILE.test(path);
}

export function isImage(path: string): boolean {
  return findImageType(path) !== null;
}

export function isPdf(path: string): boolean {
  return PDF_FILE.test(path);
}

// Files without code always show the same, so they have no Diff and File to choose from.
export function hasCode(path: string): boolean {
  return SVG_FILE.test(path) || !(isImage(path) || isPdf(path));
}
