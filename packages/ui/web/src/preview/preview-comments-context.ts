import type { FileDiffResponse } from '@pairview/shared';
import { createContext, useContext } from 'react';
import type { LineFileComment } from '../file/file-source.js';
import type { LineRange } from './select-blocks.js';

export interface PreviewComments {
  readonly diff: FileDiffResponse;
  // Those that show under a block.
  readonly comments: readonly LineFileComment[];
  // The lines that a comment is being written on.
  readonly formLines: LineRange | null;
  // The same ones, or those the mouse is being dragged over.
  readonly selectedLines: LineRange | null;
  readonly selectLines: (lines: LineRange) => void;
  readonly openForm: (lines: LineRange) => void;
  readonly closeForm: () => void;
}

export const PreviewCommentsContext = createContext<PreviewComments | null>(null);

export function usePreviewComments(): PreviewComments {
  const previewComments = useContext(PreviewCommentsContext);

  if (previewComments === null) throw new Error('This component must be inside a preview');

  return previewComments;
}
