// Logs every moment this process could not run for over 250 ms: the whole runner paused.
import { appendFileSync } from 'node:fs';
const LOG = process.argv[2];
let last = Date.now();
setInterval(() => {
  const now = Date.now();
  if (now - last > 250) appendFileSync(LOG, `pause ${new Date(last).toISOString()} ${now - last} ms\n`);
  last = now;
}, 50);
