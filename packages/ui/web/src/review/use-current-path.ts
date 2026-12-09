import { useEffect, useState } from 'react';
import { findCurrentPath, getFilesPane } from './files-pane.js';

// Follows the scroll, so that the tree shows which file is on screen.
export function useCurrentPath(files: readonly unknown[]): string | null {
  const [currentPath, setCurrentPath] = useState<string | null>(null);

  useEffect(() => {
    const pane = getFilesPane();
    let frame = 0;

    function update(): void {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setCurrentPath(findCurrentPath());
      });
    }

    update();
    pane?.addEventListener('scroll', update, { passive: true });

    return () => {
      pane?.removeEventListener('scroll', update);
      cancelAnimationFrame(frame);
    };
  }, [files]);

  useEffect(() => {
    document.querySelector('.tree-file[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  }, [currentPath]);

  return currentPath;
}
