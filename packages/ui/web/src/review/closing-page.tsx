import type { ReactElement } from 'react';

interface ClosingPageProps {
  readonly approved: boolean;
}

// Shown once the last review ended in a Pairview that was started for it, just before it stops.
export function ClosingPage({ approved }: ClosingPageProps): ReactElement {
  return (
    <div className="start">
      <h1>{approved ? 'Review approved' : 'Review ended'}</h1>
      <div className="panel" role="status">
        <p>Pairview is closing. You can close this tab.</p>
      </div>
    </div>
  );
}
