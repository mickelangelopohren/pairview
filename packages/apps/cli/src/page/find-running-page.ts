import type { AddressFile, PageAddress } from './address-file.js';

const ANSWER_TIMEOUT_MS = 2000;

// A page killed without stopping leaves its file behind, so the address counts only if the page
// answers there with the same token.
export async function findRunningPage(addressFile: AddressFile): Promise<PageAddress | null> {
  const address = addressFile.read();

  if (address === null) return null;

  const answers = await answersWithToken(address);

  return answers ? address : null;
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
