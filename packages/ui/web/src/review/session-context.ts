import { createContext, useContext } from 'react';
import type { ReviewSession } from './review-session.js';

export const SessionContext = createContext<ReviewSession | null>(null);

export function useSession(): ReviewSession {
  const session = useContext(SessionContext);

  if (session === null) throw new Error('SessionContext is missing');

  return session;
}
