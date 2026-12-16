import type { ReviewResponse } from '@pairview/shared';
import { useRef, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { Icon } from '../common/icon.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import { useSession } from './session-context.js';

interface SendReviewProps {
  readonly review: ReviewResponse;
  readonly busy: boolean;
}

export function SendReview({ review, busy }: SendReviewProps): ReactElement {
  const session = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const { number, comments } = review.openRound;
  const commentCount = comments.length;

  function open(): void {
    if (!confirmLosingDraft(document)) return;

    dialog.current?.showModal();
  }

  function close(): void {
    dialog.current?.close();
  }

  // The agent gets the round by itself, so there is nothing more to say once it is sent.
  async function send(): Promise<void> {
    await session.send();
    close();
  }

  return (
    <>
      <button type="button" className="review-action send" disabled={busy} onClick={open}>
        <Icon name="arrow" />
        Send review
        {commentCount > 0 && <span className="badge">{commentCount}</span>}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="send-title">
        <h2 id="send-title">Send round {number}?</h2>
        <p>
          {commentCount === 0
            ? 'This round has no comments.'
            : `It has ${formatCount(commentCount, 'comment')}. You cannot change them after sending.`}
        </p>
        <div className="actions">
          <button
            type="button"
            className="send"
            disabled={busy}
            onClick={() => {
              void send();
            }}
          >
            {busy ? 'Sending…' : `Send round ${String(number)}`}
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
