import { useState, type ReactElement } from 'react';
import { formatLines } from '../common/format.js';
import { Icon } from '../common/icon.js';
import { useReviewEnded } from '../review/review-ended-context.js';
import { useSession } from '../review/session-context.js';
import { CommentForm } from './comment-form.js';
import type { FileComment } from './file-source.js';
import { getLastLine } from './place-comments.js';

interface CommentNoteProps {
  readonly comment: FileComment;
  readonly showsCode?: boolean;
}

export function CommentNote({ comment, showsCode = false }: CommentNoteProps): ReactElement {
  const { id, body, wholeFile, roundNumber, roundStatus, outdated } = comment;
  const session = useSession();
  const ended = useReviewEnded();
  const canChange = roundStatus === 'open' && !ended;
  const [isEditing, setIsEditing] = useState(false);
  const place = describePlace(comment);

  async function save(newBody: string): Promise<boolean> {
    const saved = await session.editComment(id, newBody);

    if (saved) setIsEditing(false);

    return saved;
  }

  if (isEditing) {
    return (
      <CommentForm
        place={place}
        action="Save"
        initialBody={body}
        onSave={save}
        onCancel={() => {
          setIsEditing(false);
        }}
      />
    );
  }

  return (
    <div className="note">
      <small>
        {place}
        {roundStatus === 'sent' && ` · Sent in round ${String(roundNumber)}`}
      </small>
      {outdated && <span className="pill">Outdated</span>}
      {showsCode && !wholeFile && <pre>{comment.codeLines.join('\n')}</pre>}
      <p>{body}</p>
      {canChange && (
        <div className="note-actions">
          <button
            type="button"
            className="edit"
            onClick={() => {
              setIsEditing(true);
            }}
          >
            <Icon name="edit" /> Edit
          </button>
          <button
            type="button"
            className="delete"
            onClick={() => {
              void session.deleteComment(id);
            }}
          >
            <Icon name="delete" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function describePlace(comment: FileComment): string {
  if (comment.wholeFile) return 'Whole file';

  const lines = formatLines(comment.line, getLastLine(comment));

  return comment.side === 'old' ? `${lines} of the old version` : lines;
}
