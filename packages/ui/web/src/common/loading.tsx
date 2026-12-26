import type { ReactElement } from 'react';

interface LoadingProps {
  readonly label: string;
}

// Shows only after a moment, so that what loads at once does not flicker.
export function Loading({ label }: LoadingProps): ReactElement {
  return (
    <p className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  );
}
