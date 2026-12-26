import type { MouseEvent, ReactElement } from 'react';
import { formatLines } from '../common/format.js';
import { CommentForm } from '../file/comment-form.js';
import { CommentNote } from '../file/comment-note.js';
import type { LineFileComment } from '../file/file-source.js';
import { getLastLine } from '../file/place-comments.js';
import { useReviewEnded } from '../review/review-ended-context.js';
import { useSession } from '../review/session-context.js';
import type { BlockProperties } from './mark-blocks.js';
import { usePreviewComments } from './preview-comments-context.js';
import { startSelectingBlocks, type LineRange } from './select-blocks.js';

const LEFT_BUTTON = 0;

interface AddCommentButtonProps extends LineRange {
  // Code has a button on each line: going through all of them with Tab would take too long.
  readonly isTabStop?: boolean;
}

interface BlockCommentsProps {
  readonly block: BlockProperties;
}

export function AddCommentButton(props: AddCommentButtonProps): ReactElement | null {
  const { firstLine, lastLine, isTabStop = true } = props;
  const { selectedLines, selectLines, openForm } = usePreviewComments();
  const ended = useReviewEnded();

  if (ended) return null;

  const isSelected =
    selectedLines !== null &&
    firstLine >= selectedLines.firstLine &&
    lastLine <= selectedLines.lastLine;

  function pressMouse(event: MouseEvent<HTMLButtonElement>): void {
    if (event.button !== LEFT_BUTTON) return;

    event.preventDefault();
    startSelectingBlocks(event.currentTarget, { onChange: selectLines, onFinish: openForm });
  }

  // The mouse already opened the form when it was released.
  function click(event: MouseEvent<HTMLButtonElement>): void {
    const isFromKeyboard = event.detail === 0;

    if (isFromKeyboard) openForm({ firstLine, lastLine });
  }

  return (
    <button
      type="button"
      className="add-comment"
      aria-label={`Comment on ${formatLines(firstLine, lastLine).toLowerCase()}`}
      title="Click to comment, or drag to choose more blocks"
      data-first-line={firstLine}
      data-last-line={lastLine}
      data-selected={isSelected}
      tabIndex={isTabStop ? 0 : -1}
      onMouseDown={pressMouse}
      onClick={click}
    />
  );
}

export function BlockComments({ block }: BlockCommentsProps): ReactElement | null {
  const { comments, formLines } = usePreviewComments();
  const ownComments = comments.filter((comment) => isOwnedBy(block, comment));
  const newCommentLines = findNewCommentLines(block, formLines);

  if (ownComments.length === 0 && newCommentLines === null) return null;

  return (
    <div className="block-comments">
      {ownComments.map((comment) => (
        <CommentNote
          key={comment.id}
          comment={comment}
          showsCode={!isAboutWholeBlock(block, comment)}
        />
      ))}
      {newCommentLines !== null && <NewComment lines={newCommentLines} />}
    </div>
  );
}

export function useHasComments(block: BlockProperties): boolean {
  const { comments, formLines } = usePreviewComments();
  const hasComments = comments.some((comment) => isOwnedBy(block, comment));

  return hasComments || findNewCommentLines(block, formLines) !== null;
}

function NewComment({ lines }: { readonly lines: LineRange }): ReactElement {
  const { firstLine, lastLine } = lines;
  const { diff, closeForm } = usePreviewComments();
  const session = useSession();

  async function save(body: string): Promise<boolean> {
    const codeLines = diff.newLines.slice(firstLine - 1, lastLine);
    const comment = { path: diff.path, side: 'new', line: firstLine, codeLines, body } as const;
    const added = await session.addComment(comment);

    if (added) closeForm();

    return added;
  }

  return (
    <div className="new-comment">
      <CommentForm
        key={`${String(firstLine)} ${String(lastLine)}`}
        place={formatLines(firstLine, lastLine)}
        action="Add comment"
        onSave={save}
        onCancel={closeForm}
      />
    </div>
  );
}

// As in Diff and File, a comment shows under the last of its lines.
function isOwnedBy({ ownsFrom, ownsTo }: BlockProperties, comment: LineFileComment): boolean {
  const lastLine = getLastLine(comment);

  return lastLine >= ownsFrom && lastLine <= ownsTo;
}

// The form opens where its comment will show.
function findNewCommentLines(
  { ownsFrom, ownsTo }: BlockProperties,
  formLines: LineRange | null,
): LineRange | null {
  if (formLines === null) return null;

  const isHere = formLines.lastLine >= ownsFrom && formLines.lastLine <= ownsTo;

  return isHere ? formLines : null;
}

function isAboutWholeBlock(
  { firstLine, lastLine }: BlockProperties,
  comment: LineFileComment,
): boolean {
  return comment.line === firstLine && getLastLine(comment) === lastLine;
}
