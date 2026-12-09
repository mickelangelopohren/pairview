import type { ReactElement } from 'react';

const PATHS = Object.freeze({
  chevron: 'M4 6l4 4 4-4',
  delete: 'M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 7v4M9.3 7v4',
  edit: 'M3 13l.7-3 6.8-6.8a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2L6 12.3z',
  file: 'M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3',
  settings:
    'M2 4.5h7M13 4.5h1M2 11.5h1M7 11.5h7M11 2.7a1.8 1.8 0 1 0 .01 0M5 9.7a1.8 1.8 0 1 0 .01 0',
});

interface IconProps {
  readonly name: keyof typeof PATHS;
}

export function Icon({ name }: IconProps): ReactElement {
  return (
    <svg className={`icon icon-${name}`} viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
