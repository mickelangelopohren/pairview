import { HttpReviewClient } from '@pairview/client-http';
import { App } from '@pairview/web';
import { createRoot } from 'react-dom/client';
import { readPageAddress } from './page-address.js';
import { takeSessionToken } from './session-token.js';

const root = document.getElementById('root');

if (root === null) throw new Error('index.html has no root element');

const address = readPageAddress(location.hash);
const client = new HttpReviewClient(takeSessionToken(address.token));

createRoot(root).render(<App client={client} linkedReviewId={address.reviewId} />);

// Opening a new address from the terminal in the same tab only changes what comes after the #.
window.addEventListener('hashchange', () => {
  location.reload();
});
