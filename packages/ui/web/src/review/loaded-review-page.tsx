import { useCallback, useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import { FileCard } from '../file/file-card.js';
import { getCommentsKey, type CodeMode, type FileMode } from '../file/file-source.js';
import { getCodeTheme, type ChangeSettings, type Settings } from '../settings/settings.js';
import type { Target } from '../start/target.js';
import { FileTree } from '../tree/file-tree.js';
import { TreeResizer } from '../tree/tree-resizer.js';
import { useTreeWidth } from '../tree/tree-width.js';
import { jumpToFile } from './files-pane.js';
import { ReviewEndedContext } from './review-ended-context.js';
import {
  isEnded,
  type Comparison,
  type EndingSettings,
  type LoadedReview,
} from './review-session.js';
import { TopBar } from './top-bar.js';
import { useCurrentPath } from './use-current-path.js';

interface LoadedReviewPageProps {
  readonly target: Target;
  readonly loaded: LoadedReview;
  readonly busy: boolean;
  readonly endingSettings: EndingSettings;
  readonly lastApprovalMessage: string;
  readonly settings: Settings;
  readonly onChangeSettings: ChangeSettings;
  readonly onLeave: () => void;
}

type ModesByPath = Readonly<Record<string, FileMode>>;

export function LoadedReviewPage(props: LoadedReviewPageProps): ReactElement {
  const { target, loaded, busy, settings, onChangeSettings, onLeave } = props;
  const { review, snapshotId, comparison, files } = loaded;
  const [treeWidth, resizeTree] = useTreeWidth();
  const [modes, setModes] = useState<ModesByPath>({});
  const currentPath = useCurrentPath(files);
  const codeTheme = getCodeTheme(settings);
  const ended = isEnded(review);
  const source = useMemo(
    () => ({ reviewId: review.id, snapshotId, comparison }),
    [review.id, snapshotId, comparison],
  );

  const changeMode = useCallback((path: string, mode: FileMode) => {
    setModes((oldModes) => ({ ...oldModes, [path]: mode }));
  }, []);

  function changeAllFilesMode(mode: CodeMode): void {
    onChangeSettings({ allFilesMode: mode });
    setModes({});
  }

  return (
    <ReviewEndedContext value={ended}>
      <div
        className="review"
        data-compact-diff={settings.compactDiff}
        data-compact-file={settings.compactFile}
        style={{ '--tree-width': `${String(treeWidth)}px` } as CSSProperties}
      >
        <TopBar
          target={target}
          loaded={loaded}
          busy={busy}
          endingSettings={props.endingSettings}
          lastApprovalMessage={props.lastApprovalMessage}
          settings={settings}
          onChangeAllFilesMode={changeAllFilesMode}
          onChangeSettings={onChangeSettings}
          onLeave={onLeave}
        />
        <nav aria-label="Changed files">
          <FileTree files={files} activePath={currentPath} onOpen={jumpToFile} />
        </nav>
        <TreeResizer width={treeWidth} onResize={resizeTree} />
        <main data-code={codeTheme}>
          {files.length === 0 && <NoChanges comparison={comparison} ended={ended} />}
          {files.map((file) => (
            <FileCard
              key={file.path}
              file={file}
              source={source}
              mode={
                file.status === 'deleted' ? 'diff' : (modes[file.path] ?? settings.allFilesMode)
              }
              theme={codeTheme === 'light' ? 'light' : 'dark'}
              commentsKey={getCommentsKey(review, file.path)}
              onChangeMode={changeMode}
            />
          ))}
        </main>
      </div>
    </ReviewEndedContext>
  );
}

interface NoChangesProps {
  readonly comparison: Comparison;
  readonly ended: boolean;
}

function NoChanges({ comparison, ended }: NoChangesProps): ReactElement {
  if (comparison === 'full') return <p className="no-changes">There are no changes to review.</p>;

  if (ended) return <p className="no-changes">Nothing changed since the last round.</p>;

  return (
    <p className="no-changes">
      Nothing changed since the last round. When the code changes, click Refresh.
    </p>
  );
}
