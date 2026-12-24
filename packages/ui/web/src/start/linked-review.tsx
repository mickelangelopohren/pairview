import { useEffect, useState, type ReactElement } from 'react';
import { PairviewClosedError } from '../client/client-error.js';
import { useClient } from '../client/client-context.js';
import { describeError } from '../common/describe-error.js';
import type { Target } from './target.js';

interface LinkedReviewProps {
  readonly reviewId: string;
  readonly onOpen: (target: Target) => void;
  readonly onChooseAnother: () => void;
}

// Opens the review a link points to, such as the one an agent's start_review opens.
export function LinkedReview({
  reviewId,
  onOpen,
  onChooseAnother,
}: LinkedReviewProps): ReactElement {
  const client = useClient();
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    client.findReviewTarget(reviewId).then(onOpen).catch(showError);
  }, [client, reviewId]);

  function showError(reason: unknown): void {
    const message = describeError(reason);
    setError(message);
    setClosed(reason instanceof PairviewClosedError);
  }

  return (
    <div className="start">
      <h1>Open a review</h1>
      <div className="panel">
        {error === null ? (
          <p className="hint">Opening the review…</p>
        ) : (
          <>
            <p className="error">{error}</p>
            {!closed && (
              <button type="button" className="primary" onClick={onChooseAnother}>
                Start another review
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
