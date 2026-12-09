import type { ReactElement } from 'react';
import { render, type RenderResult } from 'vitest-browser-react';
import { ClientContext } from '../../../src/client/client-context.js';
import type { ReviewClient } from '../../../src/client/review-client.js';

export function renderWithClient(
  element: ReactElement,
  client: ReviewClient,
): Promise<RenderResult> {
  return render(<ClientContext value={client}>{element}</ClientContext>);
}
