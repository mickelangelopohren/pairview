import type { PageAddress, PageAddresses } from './page-addresses.js';

const ANSWER_TIMEOUT_MS = 2000;

// The page started last. One killed without stopping leaves its file behind, so an address counts
// only if the page answers there with the same token.
export async function findRunningPage(pageAddresses: PageAddresses): Promise<PageAddress | null> {
  for (const address of pageAddresses.list()) {
    const answers = await answersWithToken(address);

    if (answers) return address;
  }

  return null;
}

async function answersWithToken({ origin, token }: PageAddress): Promise<boolean> {
  const headers = { authorization: `Bearer ${token}` };
  const signal = AbortSignal.timeout(ANSWER_TIMEOUT_MS);

  try {
    const response = await fetch(`${origin}/api/settings`, { headers, signal });

    return response.ok;
  } catch {
    return false;
  }
}
