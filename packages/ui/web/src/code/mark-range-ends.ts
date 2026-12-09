const SELECTED_NUMBERS = 'td.diff-line-num.diff-multi-select-active';
const MARKED_CELLS = 'td[data-range-end]';

// Keeps the + visible on the first and last selected lines.
export function markRangeEnds(box: HTMLElement): () => void {
  const observer = new MutationObserver(() => {
    const selected = [...box.querySelectorAll<HTMLElement>(SELECTED_NUMBERS)];
    const ends = new Set([selected.at(0), selected.at(-1)]);

    for (const cell of box.querySelectorAll<HTMLElement>(MARKED_CELLS)) {
      if (!ends.has(cell)) delete cell.dataset.rangeEnd;
    }

    for (const cell of ends) {
      if (cell !== undefined) cell.dataset.rangeEnd = 'true';
    }
  });
  observer.observe(box, { attributeFilter: ['class'], childList: true, subtree: true });

  return () => {
    observer.disconnect();
  };
}
