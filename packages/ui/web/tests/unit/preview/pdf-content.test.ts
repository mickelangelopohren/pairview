import { describe, expect, it } from 'vitest';
import { isDamagedPdf, isPdf } from '../../../src/preview/pdf-content.js';

const CLOSING_PART = 'trailer\n<< /Size 9 /Root 1 0 R /ID [<a><b>] >>\nstartxref\n5\n%%EOF';

function createWebPdf(statedLength: number, length: number): string {
  const start = `%PDF-1.7\n<< /Linearized 1 /L ${statedLength.toString()} /N 3 >>\n${CLOSING_PART}`;

  return start.padEnd(length, 'x');
}

describe('isPdf', () => {
  it('accepts a PDF, also with other bytes before it', () => {
    expect(isPdf('%PDF-1.7')).toBe(true);
    expect(isPdf(`${'x'.repeat(500)}%PDF-1.7`)).toBe(true);
  });

  it('refuses other content, also when it names a PDF much later', () => {
    expect(isPdf('<h1>Page</h1>')).toBe(false);
    expect(isPdf(`${'x'.repeat(2000)}%PDF-1.7`)).toBe(false);
  });
});

describe('isDamagedPdf', () => {
  it('accepts a PDF with its closing part', () => {
    expect(isDamagedPdf(`%PDF-1.7\n${CLOSING_PART}`)).toBe(false);
  });

  it('accepts a PDF that lost only its last bytes, as viewers do', () => {
    expect(isDamagedPdf(`%PDF-1.7\n${CLOSING_PART}`.slice(0, -12))).toBe(false);
  });

  it('finds a PDF without its closing part', () => {
    expect(isDamagedPdf('%PDF-1.7\n1 0 obj << /Type /Catalog >>')).toBe(true);
  });

  it('finds a PDF cut in the middle of its closing part', () => {
    expect(isDamagedPdf('%PDF-1.7\ntrailer\n<< /Size 9 /Root 1 0 R')).toBe(true);
  });

  it('finds a PDF for the web that is much shorter than it says', () => {
    expect(isDamagedPdf(createWebPdf(9000, 5000))).toBe(true);
  });

  it('accepts a PDF for the web that is whole, or lost only its last bytes', () => {
    expect(isDamagedPdf(createWebPdf(9000, 9000))).toBe(false);
    expect(isDamagedPdf(createWebPdf(9000, 8800))).toBe(false);
  });
});
