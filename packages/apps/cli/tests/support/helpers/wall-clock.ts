import { onTestFinished, vi } from 'vitest';

const HOUR_MS = 3_600_000;

// Until the test ends, each reading of the wall clock is an hour later than the one before.
export function makeWallClockJump(): void {
  let now = Date.now();

  const dateNow = vi.spyOn(Date, 'now').mockImplementation(() => {
    now += HOUR_MS;

    return now;
  });

  onTestFinished(() => {
    dateNow.mockRestore();
  });
}
