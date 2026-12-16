import type { ReviewResponse } from '@pairview/shared';
import { useRef, useState, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { Icon } from '../common/icon.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import type { EndingSettings } from './review-session.js';
import { useSession } from './session-context.js';

interface EndReviewProps {
  readonly review: ReviewResponse;
  readonly busy: boolean;
  readonly endingSettings: EndingSettings;
}

export function EndReview({ review, busy, endingSettings }: EndReviewProps): ReactElement {
  const session = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [stopAsking, setStopAsking] = useState(false);
  const unsentCount = review.openRound.comments.length;
  const settingKey = unsentCount === 0 ? 'askBeforeEnding' : 'askBeforeEndingWithUnsentComments';

  function start(): void {
    if (!confirmLosingDraft(document)) return;

    if (!endingSettings[settingKey]) {
      void session.end(true);

      return;
    }

    setStopAsking(false);
    dialog.current?.showModal();
  }

  function close(): void {
    dialog.current?.close();
  }

  async function confirmEnding(): Promise<void> {
    if (stopAsking) await session.changeEndingSettings({ [settingKey]: false });

    await session.end(true);
    close();
  }

  return (
    <>
      <button type="button" className="review-action end" disabled={busy} onClick={start}>
        <Icon name="cross" />
        End review
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="end-title">
        <h2 id="end-title">{describeEnding(unsentCount)}</h2>
        <p>{describeResult(unsentCount)}</p>
        <label className="check">
          <input
            type="checkbox"
            checked={stopAsking}
            onChange={(event) => {
              setStopAsking(event.target.checked);
            }}
          />
          Don't ask again
        </label>
        <div className="actions">
          <button
            type="button"
            className="danger"
            disabled={busy}
            onClick={() => {
              void confirmEnding();
            }}
          >
            End review
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}

function describeEnding(unsentCount: number): string {
  if (unsentCount === 0) return 'End the review?';

  return `End the review with ${formatCount(unsentCount, 'unsent comment')}?`;
}

function describeResult(unsentCount: number): string {
  if (unsentCount === 0) return 'It becomes read-only and cannot reopen.';

  return 'They stay in the review, read-only, and are never sent. An ended review cannot reopen.';
}
