import type { FileDiffResponse } from '@pairview/shared';
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { CommentNote } from '../file/comment-note.js';
import type { FileComment, LineFileComment } from '../file/file-source.js';
import { confirmLosingDraft } from '../review/confirm-losing-draft.js';
import { DiagramThemeContext, type DiagramTheme } from './diagram-theme-context.js';
import { MarkdownPage } from './markdown-page.js';
import { PreviewCommentsContext } from './preview-comments-context.js';
import type { LineRange } from './select-blocks.js';

export interface MarkdownPreviewProps {
  readonly diff: FileDiffResponse;
  readonly comments: readonly FileComment[];
  readonly theme: DiagramTheme;
}

interface CommentLines extends LineRange {
  // After a refresh, the lines can belong to other blocks.
  readonly diff: FileDiffResponse;
}

// The new version of a Markdown file, as it reads, with its comments. Loaded only when a preview
// opens: see LazyMarkdownPreview.
export function MarkdownPreview({ diff, comments, theme }: MarkdownPreviewProps): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<CommentLines | null>(null);
  const [dragged, setDragged] = useState<LineRange | null>(null);
  const formLines = form?.diff === diff ? form : null;
  const commentsAbove = comments.filter((comment) => !hasPlace(comment));

  const previewComments = useMemo(() => {
    function openForm(lines: LineRange): void {
      setDragged(null);

      const newComment = box.current?.querySelector('.new-comment') ?? null;
      const canOpen = newComment === null || confirmLosingDraft(newComment);

      if (!isSameRange(lines, formLines) && canOpen) setForm({ ...lines, diff });
    }

    function closeForm(): void {
      setForm(null);
    }

    return {
      diff,
      comments: comments.filter(hasPlace),
      formLines,
      selectedLines: dragged ?? formLines,
      selectLines: setDragged,
      openForm,
      closeForm,
    };
  }, [diff, comments, formLines, dragged]);

  return (
    <>
      {commentsAbove.map((comment) => (
        <CommentNote key={comment.id} comment={comment} showsCode />
      ))}
      <div className="markdown" ref={box}>
        <PreviewCommentsContext value={previewComments}>
          <DiagramThemeContext value={theme}>
            <MarkdownPage diff={diff} />
          </DiagramThemeContext>
        </PreviewCommentsContext>
      </div>
    </>
  );
}

// The preview has no lines of the old version, nor lines that changed since the comment.
function hasPlace(comment: FileComment): comment is LineFileComment {
  return !comment.wholeFile && comment.side === 'new' && !comment.outdated;
}

function isSameRange(one: LineRange, other: LineRange | null): boolean {
  return one.firstLine === other?.firstLine && one.lastLine === other.lastLine;
}
