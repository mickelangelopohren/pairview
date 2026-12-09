import type { KeyboardEvent, PointerEvent, ReactElement } from 'react';
import { DEFAULT_TREE_WIDTH, MAX_TREE_WIDTH, MIN_TREE_WIDTH } from './tree-width.js';

const KEY_STEPS: Readonly<Record<string, number>> = Object.freeze({
  ArrowLeft: -20,
  ArrowRight: 20,
});

interface TreeResizerProps {
  readonly width: number;
  readonly onResize: (width: number) => void;
}

export function TreeResizer({ width, onResize }: TreeResizerProps): ReactElement {
  function start(event: PointerEvent<HTMLDivElement>): void {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event: PointerEvent<HTMLDivElement>): void {
    const isDragging = event.currentTarget.hasPointerCapture(event.pointerId);

    if (isDragging) onResize(event.clientX);
  }

  function resizeWithKeys(event: KeyboardEvent): void {
    const step = KEY_STEPS[event.key];

    if (step !== undefined) onResize(width + step);
  }

  return (
    <div
      className="tree-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label="File list width"
      aria-valuenow={width}
      aria-valuemin={MIN_TREE_WIDTH}
      aria-valuemax={MAX_TREE_WIDTH}
      tabIndex={0}
      title="Drag to resize, double-click to reset"
      onPointerDown={start}
      onPointerMove={drag}
      onKeyDown={resizeWithKeys}
      onDoubleClick={() => {
        onResize(DEFAULT_TREE_WIDTH);
      }}
    />
  );
}
