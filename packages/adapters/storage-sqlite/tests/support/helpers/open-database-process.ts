import { setTimeout as wait } from 'node:timers/promises';
import { openDatabase } from '../../../src/open-database.js';

const LOCK_TIMEOUT_MS = 5000;

// Run in its own process by openInProcesses. Prints "opened", or why the database did not open.
const [path = '', startAtText = '0'] = process.argv.slice(2);
await wait(Number(startAtText) - Date.now());

try {
  const database = openDatabase(path, LOCK_TIMEOUT_MS);
  database.close();
  process.stdout.write('opened');
} catch (error) {
  process.stdout.write(error instanceof Error ? error.message : String(error));
}
