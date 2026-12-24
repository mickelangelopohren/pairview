import { useEffect, useState, useSyncExternalStore, type ReactElement } from 'react';
import { useClient } from '../client/client-context.js';
import type { ChangeSettings, Settings } from '../settings/settings.js';
import type { Target } from '../start/target.js';
import { ClosingPage } from './closing-page.js';
import { LoadedReviewPage } from './loaded-review-page.js';
import { isApproved, ReviewSession } from './review-session.js';
import { SessionContext } from './session-context.js';

interface ReviewPageProps {
  readonly target: Target;
  readonly settings: Settings;
  readonly onChangeSettings: ChangeSettings;
  readonly onLeave: () => void;
}

export function ReviewPage(props: ReviewPageProps): ReactElement {
  const { target, onLeave } = props;
  const client = useClient();
  const [session] = useState(() => new ReviewSession(client, localStorage));
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const { loaded, error, busy, endingSettings, lastApprovalMessage, closing, closed } = state;

  useEffect(() => {
    void session.open(target);
  }, [session, target]);

  if (loaded === null) {
    return (
      <div className="start">
        <div className="panel">
          <p className={error === null ? 'hint' : 'error'}>{error ?? 'Comparing the branches…'}</p>
          {!closed && (
            <button type="button" onClick={onLeave}>
              Choose another project or branch
            </button>
          )}
        </div>
      </div>
    );
  }

  if (closing) return <ClosingPage approved={isApproved(loaded.review)} />;

  return (
    <SessionContext value={session}>
      <LoadedReviewPage
        {...props}
        loaded={loaded}
        busy={busy}
        endingSettings={endingSettings}
        lastApprovalMessage={lastApprovalMessage}
      />
      {error !== null && (
        <div className="toast" role="alert">
          {error}
          <button
            type="button"
            onClick={() => {
              session.dismissError();
            }}
          >
            Close
          </button>
        </div>
      )}
    </SessionContext>
  );
}
