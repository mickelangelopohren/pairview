import type { ReactElement } from 'react';

const PATHS = Object.freeze({
  arrow: 'M3 8h10M9 4l4 4-4 4',
  check: 'M3 8.5l3.5 3.5L13 4.5',
  chevron: 'M4 6l4 4 4-4',
  comment: 'M2.5 3h11v8H8l-3.5 2.8V11h-2z',
  cross: 'M4 4l8 8M12 4l-8 8',
  delete: 'M2.5 4h11M6 4V2.5h4V4M4 4l.6 9.5h6.8L12 4M6.7 7v4M9.3 7v4',
  edit: 'M3 13l.7-3 6.8-6.8a1.4 1.4 0 0 1 2 0l.3.3a1.4 1.4 0 0 1 0 2L6 12.3z',
  file: 'M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3',
  refresh: 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9L13.5 5.7M13.5 2.2v3.5H10',
  settings:
    'M6.86 3.24L7.07 1.47L8.93 1.47L9.14 3.24L10.56 3.82L11.96 2.72L13.28 4.04L12.18 5.44L12.76 6.86L14.53 7.07L14.53 8.93L12.76 9.14L12.18 10.56L13.28 11.96L11.96 13.28L10.56 12.18L9.14 12.76L8.93 14.53L7.07 14.53L6.86 12.76L5.44 12.18L4.04 13.28L2.72 11.96L3.82 10.56L3.24 9.14L1.47 8.93L1.47 7.07L3.24 6.86L3.82 5.44L2.72 4.04L4.04 2.72L5.44 3.82z M8 5.9a2.1 2.1 0 1 0 .01 0z',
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
