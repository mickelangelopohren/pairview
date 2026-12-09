import { createContext, useContext } from 'react';
import type { ReviewClient } from './review-client.js';

export const ClientContext = createContext<ReviewClient | null>(null);

export function useClient(): ReviewClient {
  const client = useContext(ClientContext);

  if (client === null) throw new Error('ClientContext is missing');

  return client;
}
