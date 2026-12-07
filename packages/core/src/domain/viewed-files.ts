import type { ContentHash } from './file-state.js';
import type { Review } from './review.js';

export function markViewed(review: Review, path: string, contentHash: ContentHash): Review {
  const otherFiles = unmarkViewed(review, path).viewedFiles;

  return { ...review, viewedFiles: [...otherFiles, { path, viewedContentHash: contentHash }] };
}

export function unmarkViewed(review: Review, path: string): Review {
  return { ...review, viewedFiles: review.viewedFiles.filter((file) => file.path !== path) };
}

export function isViewed(review: Review, path: string, currentContentHash: ContentHash): boolean {
  return review.viewedFiles.some(
    (file) => file.path === path && file.viewedContentHash === currentContentHash,
  );
}
