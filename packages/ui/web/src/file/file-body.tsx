import type { FileDiffResponse } from '@pairview/shared';
import { useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import { LazyMarkdownPreview } from '../preview/lazy-markdown-preview.js';
import { CodeView } from './code-view.js';
import { CommentNote } from './comment-note.js';
import type { FileMode } from './file-source.js';
import { placeComments } from './place-comments.js';
import type { LoadedFile } from './use-file-diff.js';

// Drawing more rows than this makes the page slow.
const LARGE_FILE_ROWS = 3000;

interface FileBodyProps {
  readonly loaded: LoadedFile | null;
  readonly error: string | null;
  readonly expectedRows: number;
  readonly mode: FileMode;
  readonly theme: 'dark' | 'light';
}

interface LoadedBodyProps extends Pick<FileBodyProps, 'mode' | 'theme'> {
  readonly file: LoadedFile;
}

export function FileBody(props: FileBodyProps): ReactElement {
  const { loaded, error, expectedRows, mode, theme } = props;

  if (loaded !== null) {
    return (
      <div className="file-body">
        {error !== null && <p className="file-message error">{error}</p>}
        <LoadedBody file={loaded} mode={mode} theme={theme} />
      </div>
    );
  }

  if (error !== null) return <p className="file-message error">{error}</p>;

  // Saves about the space the code will need, so that the page moves less while loading.
  const rows = Math.min(expectedRows, LARGE_FILE_ROWS);
  const style = { '--rows': rows } as CSSProperties;

  return <div className="file-body file-loading" style={style} />;
}

function LoadedBody({ file, mode, theme }: LoadedBodyProps): ReactElement {
  const { diff, comments, highlighter } = file;
  const [showsLarge, setShowsLarge] = useState(false);
  const isPreview = mode === 'preview';
  const codeMode = isPreview ? 'file' : mode;
  const placed = useMemo(() => placeComments(diff, comments, codeMode), [diff, comments, codeMode]);
  const message = describeMissingCode(diff, mode);
  const isLarge = countRows(diff, mode) > LARGE_FILE_ROWS && !showsLarge;
  const showsFile = message === null && !isLarge;
  const showsPreview = showsFile && isPreview;
  const showsCode = showsFile && !isPreview;
  const commentsAbove = showsCode ? placed.above : comments;

  return (
    <>
      {!showsPreview &&
        commentsAbove.map((comment) => (
          <CommentNote key={comment.id} comment={comment} showsCode />
        ))}
      {message !== null && <p className="file-message">{message}</p>}
      {message === null && isLarge && (
        <p className="file-message">
          This file is large and may be slow to show.{' '}
          <button
            type="button"
            onClick={() => {
              setShowsLarge(true);
            }}
          >
            Show it
          </button>
        </p>
      )}
      {showsPreview && <LazyMarkdownPreview diff={diff} comments={comments} theme={theme} />}
      {showsCode && (
        <CodeView
          key={codeMode}
          diff={diff}
          mode={codeMode}
          theme={theme}
          comments={placed.inline}
          highlighter={highlighter}
        />
      )}
    </>
  );
}

function describeMissingCode(diff: FileDiffResponse, mode: FileMode): string | null {
  if (diff.binary) return 'This is not a text file, so it cannot be shown.';
  if (mode !== 'diff' && diff.newLines.length === 0) return 'This file is empty.';
  if (mode !== 'diff' || diff.hunks.length > 0) return null;
  if (diff.status === 'unchanged') return 'This file has no changes.';

  return 'No lines changed in this file.';
}

function countRows({ hunks, newLines }: FileDiffResponse, mode: FileMode): number {
  if (mode !== 'diff') return newLines.length;

  return hunks.reduce((total, hunk) => total + hunk.lines.length, 0);
}
