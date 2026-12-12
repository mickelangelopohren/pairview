const STORAGE_KEY = 'pairview-token';

// The address brings the token. It is then kept for this tab only, so that reloading works.
export function takeSessionToken(newToken: string | null): string {
  if (newToken !== null) {
    sessionStorage.setItem(STORAGE_KEY, newToken);
    history.replaceState(null, '', location.pathname);
  }

  return sessionStorage.getItem(STORAGE_KEY) ?? '';
}
