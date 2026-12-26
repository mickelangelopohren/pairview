import type { FileBytesResponse, FileDiffResponse } from '@pairview/shared';
import { useMemo } from 'react';
import type { FileSource } from '../file/file-source.js';
import { findImageType } from './image-type.js';
import { useFileBytes } from './use-file-bytes.js';

export interface ImageAddresses {
  // Null when there is no such version, or it can no longer be read.
  readonly oldAddress: string | null;
  readonly newAddress: string | null;
}

interface ImagesState {
  readonly addresses: ImageAddresses | null;
  readonly error: string | null;
}

// The images as data addresses, since an address on the server would need the page's token.
export function useImageAddresses(diff: FileDiffResponse, source: FileSource): ImagesState {
  const { bytes, error } = useFileBytes({ diff, source, enabled: diff.binary });

  const addresses = useMemo(() => {
    if (!diff.binary) return createTextAddresses(diff);

    return bytes === null ? null : createAddresses(diff.path, bytes);
  }, [diff, bytes]);

  return { addresses, error };
}

function createAddresses(path: string, { oldBytes, newBytes }: FileBytesResponse): ImageAddresses {
  return {
    oldAddress: createAddress(path, oldBytes),
    newAddress: createAddress(path, newBytes),
  };
}

function createAddress(path: string, bytes: string | null): string | null {
  return bytes === null ? null : `data:${findImageType(path) ?? ''};base64,${bytes}`;
}

// An SVG image is text, so the diff already has both versions.
function createTextAddresses({ path, oldLines, newLines }: FileDiffResponse): ImageAddresses {
  return {
    oldAddress: createTextAddress(path, oldLines),
    newAddress: createTextAddress(path, newLines),
  };
}

function createTextAddress(path: string, lines: readonly string[]): string | null {
  if (lines.length === 0) return null;

  const text = encodeURIComponent(lines.join('\n'));

  return `data:${findImageType(path) ?? ''};charset=utf-8,${text}`;
}
