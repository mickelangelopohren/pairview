import type { ReviewResponse } from '@pairview/shared';
import { useRef, useState, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { Icon } from '../common/icon.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import { useSession } from './session-context.js';

interface ApproveReviewProps {
  readonly review: ReviewResponse;
  readonly busy: boolean;
  readonly lastMessage: string;
}

export function ApproveReview({ review, busy, lastMessage }: ApproveReviewProps): ReactElement {
  const session = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState(lastMessage);
  const unsentCount = review.openRound.comments.length;

  function open(): void {
    if (!confirmLosingDraft(document)) return;

    dialog.current?.showModal();
  }

  function close(): void {
    dialog.current?.close();
  }

  // The dialog already warns about unsent comments, so approving in it confirms them.
  async function approve(): Promise<void> {
    await session.approve(message, true);
    close();
  }

  return (
    <>
      <button type="button" className="review-action approve" disabled={busy} onClick={open}>
        <Icon name="check" />
        Approve
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="approve-title">
        <h2 id="approve-title">Approve the changes?</h2>
        <p>{describeResult(unsentCount)}</p>
        <label htmlFor="approve-message" className="field-label">
          Message for the agent (optional)
        </label>
        <textarea
          id="approve-message"
          value={message}
          placeholder="Such as: commit and open the PR"
          onChange={(event) => {
            setMessage(event.target.value);
          }}
        />
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => {
              void approve();
            }}
          >
            {busy ? 'Approving…' : 'Approve'}
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}

function describeResult(unsentCount: number): string {
  const result = 'This ends the review, which becomes read-only and cannot reopen.';

  if (unsentCount === 0) return result;

  return `${result} It has ${formatCount(unsentCount, 'unsent comment')}, never sent to the agent.`;
}
