import { useEffect, useState, type RefObject } from 'react';
import { getFilesPane } from '../review/files-pane.js';

const MARGIN = '1200px';

// Becomes true when the element gets close to the screen, and stays true.
export function useNearScreen(element: RefObject<HTMLElement | null>): boolean {
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    if (element.current === null) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;

        setIsNear(true);
        observer.disconnect();
      },
      { root: getFilesPane(), rootMargin: MARGIN },
    );
    observer.observe(element.current);

    return () => {
      observer.disconnect();
    };
  }, [element]);

  return isNear;
}
