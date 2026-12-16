import type { ReactElement } from 'react';
import { Icon } from '../common/icon.js';

interface ReviewProgressProps {
  readonly viewedCount: number;
  readonly fileCount: number;
  readonly onOpenNext: () => void;
}

export function ReviewProgress(props: ReviewProgressProps): ReactElement {
  const { viewedCount, fileCount, onOpenNext } = props;
  const allViewed = fileCount > 0 && viewedCount === fileCount;

  // The button keeps its place while hidden, so nothing beside it moves at the last file.
  return (
    <span className="review-progress">
      <button
        type="button"
        title="Go to the next unviewed file"
        data-shown={!allViewed}
        disabled={fileCount === 0}
        onClick={onOpenNext}
      >
        <span className="progress">
          <span>
            <b>{viewedCount}</b> of {fileCount} viewed
          </span>
          <progress aria-hidden="true" value={viewedCount} max={Math.max(fileCount, 1)} />
        </span>
        <span className="next">Next ↓</span>
      </button>
      {allViewed && (
        <span className="all-viewed">
          <Icon name="check" />
          All {fileCount} viewed
        </span>
      )}
    </span>
  );
}
