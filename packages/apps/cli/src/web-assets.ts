import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

export interface WebAsset {
  readonly contentType: string;
  readonly content: Buffer;
}

export type WebAssets = ReadonlyMap<string, WebAsset>;

const DEFAULT_CONTENT_TYPE = 'application/octet-stream';
const CONTENT_TYPES: Readonly<Record<string, string>> = Object.freeze({
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
});

// Reading every file up front means a request can never reach any other file on the disk.
export function readWebAssets(folder: string): WebAssets {
  if (!existsSync(folder)) return new Map();

  const entries = readdirSync(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile());
  const paths = files.map((file) => join(file.parentPath, file.name));

  return new Map(paths.map((path) => [createAddress(folder, path), readAsset(path)]));
}

function createAddress(folder: string, path: string): string {
  const parts = relative(folder, path).split(sep);

  return `/${parts.join('/')}`;
}

function readAsset(path: string): WebAsset {
  const contentType = CONTENT_TYPES[extname(path)] ?? DEFAULT_CONTENT_TYPE;

  return { contentType, content: readFileSync(path) };
}
