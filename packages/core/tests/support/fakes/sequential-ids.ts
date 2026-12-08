import type { IdGenerator } from '../../../src/index.js';

export class SequentialIds implements IdGenerator {
  private lastNumber = 0;

  generate(): string {
    this.lastNumber += 1;
    return `id-${String(this.lastNumber)}`;
  }
}
