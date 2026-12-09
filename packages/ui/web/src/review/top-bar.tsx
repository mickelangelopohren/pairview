import type { ReactElement } from 'react';
import type { FileMode } from '../file/file-source.js';
import { Segmented } from '../common/segmented.js';
import { SteadyLabel } from '../common/steady-label.js';
import { SettingsMenu } from '../settings/settings-menu.js';
import type { ChangeSettings, Settings } from '../settings/settings.js';
import type { Target } from '../start/target.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import { CopyForAgent } from './copy-for-agent.js';
import { findCurrentPath, jumpToFile } from './files-pane.js';
import { findNextUnviewed } from './find-next-unviewed.js';
import type { Comparison, LoadedReview } from './review-session.js';
import { SendReview } from './send-review.js';
import { useSession } from './session-context.js';

interface TopBarProps {
  readonly target: Target;
  readonly loaded: LoadedReview;
  readonly busy: boolean;
  readonly allMode: FileMode;
  readonly settings: Settings;
  readonly onChangeSettings: ChangeSettings;
  readonly onChangeAllModes: (mode: FileMode) => void;
  readonly onLeave: () => void;
}

const REFRESH_LABELS = Object.freeze(['Refresh diff', 'Refreshing…'] as const);

const MODE_OPTIONS = Object.freeze([
  { value: 'diff', label: 'All: Diff' },
  { value: 'file', label: 'All: File' },
] as const);

const COMPARISON_OPTIONS = Object.freeze([
  { value: 'round', label: 'Since last round' },
  { value: 'full', label: 'Full' },
] as const);

export function TopBar(props: TopBarProps): ReactElement {
  const { target, loaded, busy, allMode, settings } = props;
  const { review, comparison, files } = loaded;
  const session = useSession();
  const viewedFiles = files.filter((file) => file.viewed);
  const wasSent = review.sentRounds.length > 0;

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

  function changeAllModes(mode: FileMode): void {
    if (confirmLosingDraft(document)) props.onChangeAllModes(mode);
  }

  function leave(): void {
    if (confirmLosingDraft(document)) props.onLeave();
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
        <span className="pill">Round {review.openRound.number}</span>
      </div>
      <div className="top-tools">
        {wasSent && (
          <Segmented
            label="Compare"
            value={comparison}
            options={COMPARISON_OPTIONS}
            onChange={compare}
          />
        )}
        <Segmented
          label="Show all files as"
          value={allMode}
          options={MODE_OPTIONS}
          onChange={changeAllModes}
        />
        <button
          type="button"
          disabled={viewedFiles.length === files.length}
          onClick={openNextUnviewed}
        >
          Next unviewed ↓
        </button>
        <button type="button" disabled={busy} onClick={refresh}>
          <SteadyLabel labels={REFRESH_LABELS} shown={busy ? 'Refreshing…' : 'Refresh diff'} />
        </button>
        {wasSent && <CopyForAgent />}
      </div>
      <div className="top-status">
        <span className="counts">
          <ins>+{sum(files.map((file) => file.addedLines))}</ins>{' '}
          <del>−{sum(files.map((file) => file.removedLines))}</del>
        </span>
        <div className="progress">
          <span>
            <b>{viewedFiles.length}</b> of {files.length} viewed
          </span>
          <progress
            aria-label="Files viewed"
            value={viewedFiles.length}
            max={Math.max(files.length, 1)}
          />
        </div>
        <SettingsMenu settings={settings} onChange={props.onChangeSettings} />
        <SendReview review={review} busy={busy} />
      </div>
    </header>
  );
}

function sum(counts: readonly number[]): number {
  return counts.reduce((total, count) => total + count, 0);
}
