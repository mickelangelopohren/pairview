import type { ReviewResponse } from '@pairview/shared';
import { useRef, useState, type ReactElement } from 'react';
import { formatCount } from '../common/format.js';
import { confirmLosingDraft } from './confirm-losing-draft.js';
import { CopyForAgent } from './copy-for-agent.js';
import { useSession } from './session-context.js';

interface SendReviewProps {
  readonly review: ReviewResponse;
  readonly busy: boolean;
}

export function SendReview({ review, busy }: SendReviewProps): ReactElement {
  const session = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [sentRound, setSentRound] = useState<number | null>(null);
  const { number, comments } = review.openRound;
  const commentCount = comments.length;

  function open(): void {
    if (!confirmLosingDraft(document)) return;

    setSentRound(null);
    dialog.current?.showModal();
  }

  function close(): void {
    dialog.current?.close();
  }

  async function send(): Promise<void> {
    const sent = await session.send();

    if (sent) setSentRound(number);
    else close();
  }

  return (
    <>
      <button type="button" className="primary send" disabled={busy} onClick={open}>
        Send review
        {commentCount > 0 && <span className="badge">{commentCount}</span>}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby="send-title">
        {sentRound === null ? (
          <>
            <h2 id="send-title">Send round {number}?</h2>
            <p>
              {commentCount === 0
                ? 'This round has no comments.'
                : `It has ${formatCount(commentCount, 'comment')}. You cannot change them after sending.`}
            </p>
            <div className="actions">
              <button
                type="button"
                className="primary"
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
          </>
        ) : (
          <>
            <h2 id="send-title">Round {sentRound} sent</h2>
            <p>Copy it and paste it to your agent. Round {number} is now open.</p>
            <div className="actions">
              <CopyForAgent />
              <button type="button" onClick={close}>
                Close
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
