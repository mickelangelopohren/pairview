import { createContext, useContext } from 'react';

export const ReviewEndedContext = createContext(false);

export function useReviewEnded(): boolean {
  return useContext(ReviewEndedContext);
}
