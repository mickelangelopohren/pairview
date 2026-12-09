import type { DiffFileHighlighter } from '@git-diff-view/react';
import type { FileDiffResponse } from '@pairview/shared';
import { useEffect, useState } from 'react';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import { loadHighlighter } from '../highlight/highlighter.js';
import { findLanguage } from '../highlight/languages.js';
import type { FileComment, FileSource } from './file-source.js';

export interface LoadedFile {
  // Stays the same object while only comments change, so that the code is not drawn again.
  readonly diff: FileDiffResponse;
  readonly comments: readonly FileComment[];
  readonly highlighter: DiffFileHighlighter | null;
}

interface FileRequest {
  readonly path: string;
  readonly source: FileSource;
  readonly commentsKey: string;
  readonly enabled: boolean;
}

interface FileState {
  readonly file: LoadedFile | null;
  readonly error: string | null;
}

const NOT_LOADED: FileState = Object.freeze({ file: null, error: null });

export function useFileDiff(request: FileRequest): FileState {
  const { path, source, commentsKey, enabled } = request;
  const client = useClient();
  const [state, setState] = useState(NOT_LOADED);

  useEffect(() => {
    if (!enabled) return undefined;

    let isCurrent = true;

    async function load(): Promise<void> {
      const { reviewId, snapshotId, comparison } = source;
      const query = { snapshotId, path, mode: comparison };
      const [diff, highlighter] = await Promise.all([
        client.getFileDiff(reviewId, query),
        loadHighlighter(findLanguage(path)).catch(() => null),
      ]);

      if (!isCurrent) return;

      setState(({ file }) => ({ file: updateFile(file, { diff, highlighter }), error: null }));
    }

    load().catch((error: unknown) => {
      if (isCurrent) setState(({ file }) => ({ file, error: describeError(error) }));
    });

    return () => {
      isCurrent = false;
    };
  }, [client, path, source, commentsKey, enabled]);

  return state;
}

function updateFile(
  oldFile: LoadedFile | null,
  { diff, highlighter }: Omit<LoadedFile, 'comments'>,
): LoadedFile {
  const { comments } = diff;

  if (oldFile !== null && hasSameCode(oldFile.diff, diff)) return { ...oldFile, comments };

  return { diff, comments, highlighter };
}

function hasSameCode(first: FileDiffResponse, second: FileDiffResponse): boolean {
  const firstCode = JSON.stringify({ ...first, comments: [] });
  const secondCode = JSON.stringify({ ...second, comments: [] });

  return firstCode === secondCode;
}
