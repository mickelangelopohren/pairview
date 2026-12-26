import { memo, useRef, useState, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { Icon } from '../common/icon.js';
import { Segmented, type SegmentedOption } from '../common/segmented.js';
import { canPreview, hasCode } from '../preview/can-preview.js';
import { confirmLosingDraft } from '../review/confirm-losing-draft.js';
import { measureDistance } from '../review/files-pane.js';
import type { ChangedFile } from '../review/review-session.js';
import { useReviewEnded } from '../review/review-ended-context.js';
import { useSession } from '../review/session-context.js';
import { FileBody } from './file-body.js';
import { countComments, type FileMode, type FileSource } from './file-source.js';
import { useFileDiff } from './use-file-diff.js';
import { useNearScreen } from './use-near-screen.js';
import { WholeFileComment } from './whole-file-comment.js';

interface FileCardProps {
  readonly file: ChangedFile;
  readonly source: FileSource;
  readonly mode: FileMode;
  readonly theme: 'dark' | 'light';
  readonly commentsKey: string;
  readonly onChangeMode: (path: string, mode: FileMode) => void;
}

// What was on the screen when the comment was started. Changing it discards the comment.
interface CommentedView {
  readonly source: FileSource;
  readonly mode: FileMode;
}

export const FileCard = memo(function FileCard(props: FileCardProps): ReactElement {
  const { file, source, mode, theme, commentsKey, onChangeMode } = props;
  const { path, status, viewed, addedLines, removedLines } = file;
  const session = useSession();
  const ended = useReviewEnded();
  const card = useRef<HTMLElement>(null);
  const isNear = useNearScreen(card);
  const loading = useFileDiff({ path, source, commentsKey, enabled: isNear && !viewed });
  const commentCount = countComments(commentsKey);
  const [commentedView, setCommentedView] = useState<CommentedView | null>(null);
  const isCommenting = commentedView?.source === source && commentedView.mode === mode;

  function canDiscard(): boolean {
    return card.current === null || confirmLosingDraft(card.current);
  }

  function changeMode(newMode: FileMode): void {
    if (canDiscard()) onChangeMode(path, newMode);
  }

  function returnToStart(): void {
    const element = card.current;
    const startIsHidden = element !== null && measureDistance(element) < 0;

    if (startIsHidden) {
      requestAnimationFrame(() => {
        element.scrollIntoView();
      });
    }
  }

  // The form opens at the start of the file.
  function startComment(): void {
    setCommentedView({ source, mode });
    returnToStart();
  }

  function closeComment(): void {
    setCommentedView(null);
  }

  // Closing a file scrolled past its start would leave the screen in the middle of another file.
  function toggleViewed(): void {
    if (!canDiscard()) return;

    closeComment();
    void session.setViewed(file, !viewed);

    if (!viewed) returnToStart();
  }

  return (
    <section className="file" data-path={path} data-mode={mode} ref={card}>
      <div className="file-header">
        <h2 title={path}>{path}</h2>
        {commentCount > 0 && <span className="pill">{formatCount(commentCount, 'comment')}</span>}
        <span className="pill">{status}</span>
        {loading.file?.diff.encodingChanged === true && (
          <span className="pill" title="The text of this file is now saved in another encoding">
            encoding changed
          </span>
        )}
        <span className="counts">
          <ins>+{addedLines}</ins> <del>−{removedLines}</del>
        </span>
        {hasCode(path) && (
          <Segmented label="Show as" value={mode} options={listModes(file)} onChange={changeMode} />
        )}
        {!ended && (
          <button
            type="button"
            className="comment-on-file"
            title="Comment on the whole file"
            disabled={viewed}
            onClick={startComment}
          >
            <Icon name="comment" />
            <span>Comment</span>
          </button>
        )}
        <label className="viewed">
          <input type="checkbox" checked={viewed} disabled={ended} onChange={toggleViewed} /> Viewed
        </label>
      </div>
      {isCommenting && !ended && !viewed && <WholeFileComment path={path} onClose={closeComment} />}
      {!viewed && (
        <FileBody
          loaded={loading.file}
          error={loading.error}
          source={source}
          expectedRows={addedLines + removedLines}
          mode={mode}
          theme={theme}
        />
      )}
    </section>
  );
});

// A deleted file has no new version to show.
function listModes({ path, status }: ChangedFile): readonly SegmentedOption<FileMode>[] {
  const disabled = status === 'deleted';
  const codeModes = [
    { value: 'diff', label: 'Diff' },
    { value: 'file', label: 'File', disabled },
  ] as const;

  if (!canPreview(path)) return codeModes;

  return [...codeModes, { value: 'preview', label: 'Preview', disabled }];
}
