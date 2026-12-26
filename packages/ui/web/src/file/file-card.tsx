import { memo, useRef, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { Segmented, type SegmentedOption } from '../common/segmented.js';
import { canPreview } from '../preview/can-preview.js';
import { confirmLosingDraft } from '../review/confirm-losing-draft.js';
import { measureDistance } from '../review/files-pane.js';
import type { ChangedFile } from '../review/review-session.js';
import { useReviewEnded } from '../review/review-ended-context.js';
import { useSession } from '../review/session-context.js';
import { FileBody } from './file-body.js';
import { countComments, type FileMode, type FileSource } from './file-source.js';
import { useFileDiff } from './use-file-diff.js';
import { useNearScreen } from './use-near-screen.js';

interface FileCardProps {
  readonly file: ChangedFile;
  readonly source: FileSource;
  readonly mode: FileMode;
  readonly theme: 'dark' | 'light';
  readonly commentsKey: string;
  readonly onChangeMode: (path: string, mode: FileMode) => void;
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

  function canDiscard(): boolean {
    return card.current === null || confirmLosingDraft(card.current);
  }

  function changeMode(newMode: FileMode): void {
    if (canDiscard()) onChangeMode(path, newMode);
  }

  // Closing a file scrolled past its start would leave the screen in the middle of another file.
  function toggleViewed(): void {
    if (!canDiscard()) return;

    const element = card.current;
    const startIsHidden = element !== null && measureDistance(element) < 0;

    void session.setViewed(file, !viewed);

    if (!viewed && startIsHidden) {
      requestAnimationFrame(() => {
        element.scrollIntoView();
      });
    }
  }

  return (
    <section className="file" data-path={path} data-mode={mode} ref={card}>
      <div className="file-header">
        <h2 title={path}>{path}</h2>
        {commentCount > 0 && <span className="pill">{formatCount(commentCount, 'comment')}</span>}
        <span className="pill">{status}</span>
        <span className="counts">
          <ins>+{addedLines}</ins> <del>−{removedLines}</del>
        </span>
        <Segmented label="Show as" value={mode} options={listModes(file)} onChange={changeMode} />
        <label className="viewed">
          <input type="checkbox" checked={viewed} disabled={ended} onChange={toggleViewed} /> Viewed
        </label>
      </div>
      {!viewed && (
        <FileBody
          loaded={loading.file}
          error={loading.error}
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
