// A deleted file has no content to hash, so its hash is null.
export type ContentHash = string | null;

export interface FileState {
  readonly path: string;
  readonly viewedContentHash: ContentHash;
}
