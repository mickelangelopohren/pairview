import { HttpReviewClient } from '@pairview/client-http';
import { App } from '@pairview/web';
import { createRoot } from 'react-dom/client';
import { takeSessionToken } from './session-token.js';

const root = document.getElementById('root');

if (root === null) throw new Error('index.html has no root element');

const client = new HttpReviewClient(takeSessionToken());

createRoot(root).render(<App client={client} />);

// Opening a new address from the terminal in the same tab only changes what comes after the #.
window.addEventListener('hashchange', () => {
  location.reload();
});
