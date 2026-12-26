import type { WebAsset, WebAssets } from '../web-assets.js';

const HOME_PAGE = '/index.html';

// The page shows code from the reviewed project, so only Pairview's own scripts may run in it.
// The diff library needs inline styles. Frames show PDF files that the page loaded itself, never
// another address.
export const SECURITY_HEADERS = Object.freeze({
  'content-security-policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src blob:; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
});

// Null when the page has no file at this address.
export function findWebAsset(method: string, path: string, assets: WebAssets): WebAsset | null {
  if (method !== 'GET') return null;

  const address = path === '/' ? HOME_PAGE : path;

  return assets.get(address) ?? null;
}
