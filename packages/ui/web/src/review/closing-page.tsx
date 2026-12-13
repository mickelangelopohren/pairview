import type { ReactElement } from 'react';

// Shown once the last review ended in a Pairview that was started for it, just before it stops.
export function ClosingPage(): ReactElement {
  return (
    <div className="start">
      <h1>Review ended</h1>
      <div className="panel" role="status">
        <p>Pairview is closing. You can close this tab.</p>
      </div>
    </div>
  );
}
