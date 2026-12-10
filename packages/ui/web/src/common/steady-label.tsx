import type { ReactElement } from 'react';

interface SteadyLabelProps<Label extends string> {
  readonly labels: readonly Label[];
  readonly shown: Label;
}

// Every label takes the same place, so the button is as wide as the longest one and does not
// move what is next to it when the label changes.
export function SteadyLabel<Label extends string>(props: SteadyLabelProps<Label>): ReactElement {
  const { labels, shown } = props;

  return (
    <span className="steady-label">
      {labels.map((label) => (
        <span key={label} data-shown={label === shown} aria-hidden={label !== shown}>
          {label}
        </span>
      ))}
    </span>
  );
}
