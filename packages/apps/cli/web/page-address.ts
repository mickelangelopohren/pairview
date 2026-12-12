export interface PageAddress {
  readonly token: string | null;
  readonly reviewId: string | null;
}

// The part after the # brings the token, and may link to a review: #token=…&review=…
export function readPageAddress(hash: string): PageAddress {
  const parts = new URLSearchParams(hash.slice(1));

  return { token: parts.get('token'), reviewId: parts.get('review') };
}
