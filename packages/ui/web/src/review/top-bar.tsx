import type { ReactElement } from 'react';
import type { FileMode } from '../file/file-source.js';
import { Icon } from '../common/icon.js';
import { Segmented } from '../common/segmented.js';
import { SettingsMenu } from '../settings/settings-menu.js';
import type { ChangeSettings, Settings } from '../settings/settings.js';
import type { Target } from '../start/target.js';
import { ApproveReview } from './approve-review.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import { CopyForAgent } from './copy-for-agent.js';
import { EndReview } from './end-review.js';
import { findCurrentPath, jumpToFile } from './files-pane.js';
import { findNextUnviewed } from './find-next-unviewed.js';
import {
  isApproved,
  isEnded,
  type Comparison,
  type EndingSettings,
  type LoadedReview,
} from './review-session.js';
import { ReviewProgress } from './review-progress.js';
import { SendReview } from './send-review.js';
import { useSession } from './session-context.js';

interface TopBarProps {
  readonly target: Target;
  readonly loaded: LoadedReview;
  readonly busy: boolean;
  readonly endingSettings: EndingSettings;
  readonly lastApprovalMessage: string;
  readonly settings: Settings;
  readonly onChangeSettings: ChangeSettings;
  readonly onChangeAllFilesMode: (mode: FileMode) => void;
  readonly onLeave: () => void;
}

const COMPARISON_OPTIONS = Object.freeze([
  { value: 'round', label: 'Since last round' },
  { value: 'full', label: 'Full' },
] as const);

export function TopBar(props: TopBarProps): ReactElement {
  const { target, loaded, busy, endingSettings, settings } = props;
  const { review, comparison, files } = loaded;
  const session = useSession();
  const viewedFiles = files.filter((file) => file.viewed);
  const wasSent = review.sentRounds.length > 0;
  const ended = isEnded(review);

  function openNextUnviewed(): void {
    const next = findNextUnviewed(files, findCurrentPath());

    if (next !== null) jumpToFile(next.path);
  }

  function refresh(): void {
    if (confirmLosingDraft(document)) void session.refresh();
  }

  function compare(newComparison: Comparison): void {
    if (confirmLosingDraft(document)) void session.compare(newComparison);
  }

  function changeAllFilesMode(mode: FileMode): void {
    if (confirmLosingDraft(document)) props.onChangeAllFilesMode(mode);
  }

  function leave(): void {
    if (confirmLosingDraft(document)) props.onLeave();
  }

  function changeEndingSettings(changes: Partial<EndingSettings>): void {
    void session.changeEndingSettings(changes);
  }

  return (
    <header className="top-bar">
      <div className="top-target">
        <button
          type="button"
          className="project-name"
          title="Choose another project or branch"
          onClick={leave}
        >
          {target.projectName}
        </button>
        <code title={`Compare to: ${target.baseRef}`}>{target.baseRef}</code>
        <span className="arrow">←</span>
        <code title={`Compare with: ${target.headRef}`}>{target.headRef}</code>
        {ended ? (
          <span className="pill ended" title={`Ended ${formatDate(review.endedAt)}`}>
            {isApproved(review) ? 'Approved' : 'Ended'} · read-only
          </span>
        ) : (
          <span className="pill">Round {review.openRound.number}</span>
        )}
        {!ended && (
          <button
            type="button"
            className="refresh"
            title="Read the files again"
            disabled={busy}
            aria-busy={busy}
            onClick={refresh}
          >
            <Icon name="refresh" />
            Refresh
          </button>
        )}
      </div>
      <div className="top-tools">
        <span className="counts">
          <ins>+{sum(files.map((file) => file.addedLines))}</ins>{' '}
          <del>−{sum(files.map((file) => file.removedLines))}</del>
        </span>
        <ReviewProgress
          viewedCount={viewedFiles.length}
          fileCount={files.length}
          onOpenNext={openNextUnviewed}
        />
        {wasSent && (
          <>
            <Segmented
              label="Compare"
              value={comparison}
              options={COMPARISON_OPTIONS}
              onChange={compare}
            />
            <CopyForAgent />
          </>
        )}
      </div>
      <div className="top-actions">
        {!ended && (
          <>
            <EndReview review={review} busy={busy} endingSettings={endingSettings} />
            <ApproveReview review={review} busy={busy} lastMessage={props.lastApprovalMessage} />
            <SendReview review={review} busy={busy} />
            <span className="divider" />
          </>
        )}
        <SettingsMenu
          settings={settings}
          endingSettings={endingSettings}
          onChange={props.onChangeSettings}
          onChangeAllFilesMode={changeAllFilesMode}
          onChangeEndingSettings={changeEndingSettings}
        />
      </div>
    </header>
  );
}

function formatDate(date: string | null): string {
  return date === null ? '' : new Date(date).toLocaleString();
}

function sum(counts: readonly number[]): number {
  return counts.reduce((total, count) => total + count, 0);
}
