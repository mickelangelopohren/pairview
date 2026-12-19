// Logs when each test starts and ends, to line tests up with runner pauses.
import { appendFileSync } from 'node:fs';
const LOG = process.env.TIMELINE_LOG;
const startedAt = new Map();
export default class TimelineReporter {
  onTestCaseReady(testCase) { startedAt.set(testCase.id, Date.now()); }
  onTestCaseResult(testCase) {
    const start = startedAt.get(testCase.id) ?? Date.now();
    const end = Date.now();
    const file = testCase.module.moduleId.split(/[\\/]tests[\\/]/)[1];
    appendFileSync(LOG, `test ${new Date(start).toISOString()} ${end - start} ms ${testCase.result().state} ${file} :: ${testCase.name}\n`);
  }
}
