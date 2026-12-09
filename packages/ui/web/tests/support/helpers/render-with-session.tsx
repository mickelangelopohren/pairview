import { useSyncExternalStore, type ReactElement } from 'react';
import { render, type RenderResult } from 'vitest-browser-react';
import type { ReviewClient } from '../../../src/client/review-client.js';
import {
  ReviewSession,
  type LoadedReview,
  type SessionState,
} from '../../../src/review/review-session.js';
import { SessionContext } from '../../../src/review/session-context.js';

export interface SessionScreen {
  readonly screen: RenderResult;
  readonly session: ReviewSession;
}

type LoadedState = SessionState & { readonly loaded: LoadedReview };
type RenderLoaded = (state: LoadedState) => ReactElement;

interface LoadedSessionProps {
  readonly session: ReviewSession;
  readonly renderLoaded: RenderLoaded;
}

const TARGET = Object.freeze({ repoId: 'repo', baseRef: 'main', headRef: 'feature' });

// Opens a review, then renders with its state, as the review page does.
export async function renderWithSession(
  client: ReviewClient,
  renderLoaded: RenderLoaded,
): Promise<SessionScreen> {
  const session = new ReviewSession(client, localStorage);
  await session.open(TARGET);
  const screen = await render(<LoadedSession session={session} renderLoaded={renderLoaded} />);

  return { screen, session };
}

function LoadedSession({ session, renderLoaded }: LoadedSessionProps): ReactElement {
  const state = useSyncExternalStore(session.subscribe, session.getState);
  const { loaded } = state;

  if (loaded === null) throw new Error('The review did not open');

  return <SessionContext value={session}>{renderLoaded({ ...state, loaded })}</SessionContext>;
}
