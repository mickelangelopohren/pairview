export function formatCount(count: number, noun: string): string {
  const plural = count === 1 ? noun : `${noun}s`;

  return `${String(count)} ${plural}`;
}

export function formatLines(firstLine: number, lastLine: number): string {
  if (firstLine === lastLine) return `Line ${String(firstLine)}`;

  return `Lines ${String(firstLine)} to ${String(lastLine)}`;
}
