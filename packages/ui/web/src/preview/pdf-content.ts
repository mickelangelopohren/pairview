const PDF_MARK = '%PDF-';
// Viewers look for the marks at the start and at the end of a PDF within about this many bytes.
const MARK_DISTANCE = 1024;

// The closing part of a PDF says where its contents start. Without it, viewers refuse the file.
const CLOSING_PART = /\/Root\s*\d+\s+\d+\s+R[^]*?>>/;
// A PDF made for the web has that part near its start too, but states the length of the file.
const STATED_LENGTH = /\/Linearized\b[^>]*\/L\s+(\d+)/;

export function isPdf(content: string): boolean {
  return content.slice(0, MARK_DISTANCE).includes(PDF_MARK);
}

export function isDamagedPdf(content: string): boolean {
  const statedLength = Number(STATED_LENGTH.exec(content.slice(0, MARK_DISTANCE))?.[1] ?? 0);
  const isCutShort = content.length + MARK_DISTANCE < statedLength;

  return isCutShort || !CLOSING_PART.test(content);
}
