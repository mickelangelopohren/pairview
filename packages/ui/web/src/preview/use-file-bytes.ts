import type { FileBytesResponse, FileDiffResponse } from '@pairview/shared';
import { useEffect, useState } from 'react';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import type { FileSource } from '../file/file-source.js';

export interface LoadedBytes {
  readonly bytes: FileBytesResponse | null;
  readonly error: string | null;
}

interface BytesRequest {
  readonly diff: FileDiffResponse;
  readonly source: FileSource;
  readonly enabled: boolean;
}

const NOT_LOADED: LoadedBytes = Object.freeze({ bytes: null, error: null });

export function useFileBytes({ diff, source, enabled }: BytesRequest): LoadedBytes {
  const { path } = diff;
  const client = useClient();
  const [state, setState] = useState(NOT_LOADED);

  useEffect(() => {
    if (!enabled) return undefined;

    let isCurrent = true;

    async function load(): Promise<void> {
      const { reviewId, snapshotId, comparison } = source;
      const bytes = await client.getFileBytes(reviewId, { snapshotId, path, mode: comparison });

      if (isCurrent) setState({ bytes, error: null });
    }

    load().catch((error: unknown) => {
      if (isCurrent) setState({ bytes: null, error: describeError(error) });
    });

    return () => {
      isCurrent = false;
    };
  }, [client, path, source, enabled]);

  return state;
}
