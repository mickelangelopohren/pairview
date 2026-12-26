import {
  DiffModeEnum,
  DiffViewWithMultiSelect,
  SplitSide,
  type DiffFileHighlighter,
  type DiffViewWithMultiSelectProps,
  type DiffViewWithMultiSelectRef,
} from '@git-diff-view/react';
import type { FileDiffResponse } from '@pairview/shared';
import { useCallback, useEffect, useMemo, useRef, type ReactElement } from 'react';
import { findLineChanges } from '../code/changed-lines.js';
import { drawIndentGuides } from '../code/draw-indent-guides.js';
import { highlightSameWord } from '../code/highlight-same-word.js';
import { markChangedLines } from '../code/mark-changed-lines.js';
import { markRangeEnds } from '../code/mark-range-ends.js';
import { startSelecting } from '../code/select-lines.js';
import { findLanguage } from '../highlight/languages.js';
import { formatLines } from '../common/format.js';
import { useReviewEnded } from '../review/review-ended-context.js';
import { useSession } from '../review/session-context.js';
import { CommentForm } from './comment-form.js';
import { CommentNote } from './comment-note.js';
import type { CodeMode, FileComment } from './file-source.js';
import type { PlacedComments } from './place-comments.js';
import { formatHunks, formatWholeFile } from './unified-text.js';

const FONT_SIZE = 12;

interface CodeViewProps {
  readonly diff: FileDiffResponse;
  readonly mode: CodeMode;
  readonly theme: 'dark' | 'light';
  readonly comments: PlacedComments['inline'];
  readonly highlighter: DiffFileHighlighter | null;
}

type ViewProps = DiffViewWithMultiSelectProps<readonly FileComment[]>;
type Widget = Parameters<NonNullable<ViewProps['onCreateUseWidgetHook']>>[0];
type CompleteSelection = NonNullable<ViewProps['onMultiSelectComplete']>;
type RenderForm = NonNullable<ViewProps['renderWidgetLine']>;
type ViewData = NonNullable<ViewProps['data']>;

export function CodeView(props: CodeViewProps): ReactElement {
  const { diff, mode, theme, comments, highlighter } = props;
  const session = useSession();
  const canComment = !useReviewEnded();
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<DiffViewWithMultiSelectRef>(null);
  const widget = useRef<Widget>(null);
  const data = useMemo(() => createViewData(diff, mode), [diff, mode]);

  useEffect(() => {
    if (box.current === null) return undefined;

    const lines = diff.status === 'deleted' ? diff.oldLines : diff.newLines;

    return drawIndentGuides(box.current, lines);
  }, [diff]);

  // In a new file every line would be marked, which says nothing.
  useEffect(() => {
    if (box.current === null || mode !== 'file' || diff.status !== 'modified') return undefined;

    return markChangedLines(box.current, findLineChanges(diff.hunks));
  }, [diff, mode]);

  useEffect(() => (box.current === null ? undefined : markRangeEnds(box.current)), []);

  useEffect(() => (box.current === null ? undefined : highlightSameWord(box.current)), []);

  // When one version of the file still has its colors from before, git-diff-view skips the other.
  // Asking again colors it.
  useEffect(() => {
    const diffFile = view.current?.getDiffFileInstance();

    if (highlighter === null || !diffFile) return;

    diffFile.initSyntax({ registerHighlighter: highlighter });
    diffFile.notifyAll();
  }, [data, highlighter]);

  const saveWidget = useCallback((newWidget: Widget) => {
    widget.current = newWidget;
  }, []);

  // git-diff-view stores the selection right after this call, so the form must open after it.
  const openForm = useCallback<CompleteSelection>(({ range }) => {
    const side = range.side === 'old' ? SplitSide.old : SplitSide.new;
    const lineNumber = Math.max(range.startLineNumber, range.endLineNumber);

    setTimeout(() => {
      widget.current?.getReadonlyState().setWidget({ side, lineNumber });
    });
  }, []);

  const renderForm: RenderForm = ({ side, lineNumber, fromLineNumber, onClose }) => {
    const ends = [fromLineNumber || lineNumber, lineNumber];
    const firstLine = Math.min(...ends);
    const lastLine = Math.max(...ends);
    const lineSide = side === SplitSide.old ? 'old' : 'new';

    function close(): void {
      view.current?.clearSelection();
      clearPreselectedLines(view.current);
      onClose();
    }

    async function save(body: string): Promise<boolean> {
      const lines = lineSide === 'old' ? diff.oldLines : diff.newLines;
      const codeLines = lines.slice(firstLine - 1, lastLine);
      const comment = {
        path: diff.path,
        side: lineSide,
        line: firstLine,
        codeLines,
        body,
      } as const;
      const added = await session.addComment(comment);

      if (added) close();

      return added;
    }

    return (
      <CommentForm
        key={`${lineSide} ${String(firstLine)} ${String(lastLine)}`}
        place={formatLines(firstLine, lastLine)}
        action="Add comment"
        onSave={save}
        onCancel={close}
      />
    );
  };

  return (
    <div
      ref={box}
      onMouseDownCapture={(event) => {
        if (canComment) startSelecting(event.nativeEvent, event.currentTarget);
      }}
    >
      <DiffViewWithMultiSelect<readonly FileComment[]>
        ref={view}
        data={data}
        extendData={comments}
        diffViewMode={DiffModeEnum.Unified}
        diffViewTheme={theme}
        diffViewFontSize={FONT_SIZE}
        diffViewHighlight={highlighter !== null}
        {...(highlighter !== null && { registerHighlighter: highlighter })}
        diffViewAddWidget={canComment}
        enableMultiSelect={canComment}
        onCreateUseWidgetHook={saveWidget}
        onMultiSelectComplete={openForm}
        renderWidgetLine={renderForm}
        renderExtendLine={({ data: lineComments }) =>
          lineComments.map((comment) => <CommentNote key={comment.id} comment={comment} />)
        }
      />
    </div>
  );
}

function createViewData(diff: FileDiffResponse, mode: CodeMode): ViewData {
  const { path, hunks, oldLines, newLines } = diff;
  const fileLang = findLanguage(path);
  const oldContent = joinLines(mode === 'file' ? newLines : oldLines);
  const text = mode === 'file' ? formatWholeFile(path, newLines) : formatHunks(path, hunks);

  return {
    oldFile: { fileName: path, fileLang, content: oldContent },
    newFile: { fileName: path, fileLang, content: joinLines(newLines) },
    hunks: [text],
  };
}

function joinLines(lines: readonly string[]): string | null {
  return lines.length === 0 ? null : `${lines.join('\n')}\n`;
}

// The library clears them only when given undefined, which its types do not allow.
function clearPreselectedLines(view: DiffViewWithMultiSelectRef | null): void {
  const clear = view?.setPreselectedLines as ((lines: undefined) => void) | undefined;

  clear?.(undefined);
}
