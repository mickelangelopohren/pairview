import type { FileDiffResponse } from '@pairview/shared';
import { useEffect, useState } from 'react';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import type { FileSource } from '../file/file-source.js';
import { findImageType } from './image-type.js';

export interface ImageAddresses {
  // Null when there is no such version, or it can no longer be read.
  readonly oldAddress: string | null;
  readonly newAddress: string | null;
}

interface ImagesState {
  readonly addresses: ImageAddresses | null;
  readonly error: string | null;
}

const NOT_LOADED: ImagesState = Object.freeze({ addresses: null, error: null });

// The images as data addresses, since an address on the server would need the page's token.
export function useImageAddresses(diff: FileDiffResponse, source: FileSource): ImagesState {
  const client = useClient();
  const [state, setState] = useState(NOT_LOADED);

  useEffect(() => {
    let isCurrent = true;

    async function load(): Promise<void> {
      const addresses = diff.binary ? await loadAddresses(diff.path) : createTextAddresses(diff);

      if (isCurrent) setState({ addresses, error: null });
    }

    async function loadAddresses(path: string): Promise<ImageAddresses> {
      const { reviewId, snapshotId, comparison } = source;
      const query = { snapshotId, path, mode: comparison };
      const { oldBytes, newBytes } = await client.getFileBytes(reviewId, query);

      return {
        oldAddress: createAddress(path, oldBytes),
        newAddress: createAddress(path, newBytes),
      };
    }

    load().catch((error: unknown) => {
      if (isCurrent) setState({ addresses: null, error: describeError(error) });
    });

    return () => {
      isCurrent = false;
    };
  }, [client, diff, source]);

  return state;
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
