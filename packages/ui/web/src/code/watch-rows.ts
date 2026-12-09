// git-diff-view draws the rows by itself, so this runs `update` whenever they change.
export function watchRows(box: HTMLElement, update: () => void): () => void {
  let frame = requestAnimationFrame(update);

  const observer = new MutationObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  });
  observer.observe(box, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
