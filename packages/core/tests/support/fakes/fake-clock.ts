import type { Clock } from '../../../src/index.js';

export class FakeClock implements Clock {
  constructor(private currentTime: Date) {}

  now(): Date {
    return this.currentTime;
  }

  setTime(time: Date): void {
    this.currentTime = time;
  }
}
