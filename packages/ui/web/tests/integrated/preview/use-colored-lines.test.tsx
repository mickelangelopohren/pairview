import { expect, it } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { useColoredLines } from '../../../src/preview/use-colored-lines.js';

type Hook = ReturnType<typeof useColoredLines>;

function readText(lines: Hook): string {
  return lines.map((parts) => parts.map(({ text }) => text).join('')).join('\n');
}

function hasColors(lines: Hook): boolean {
  return lines.flat().some(({ style }) => Object.keys(style).length > 0);
}

it('shows new code at once, without the colors of the old one', async () => {
  const hook = await renderHook((code?: string) =>
    useColoredLines(code ?? 'const x = 1;', 'typescript'),
  );
  await expect.poll(() => hasColors(hook.result.current)).toBe(true);

  await hook.rerender('let y = 2;\nlet z = 3;');

  expect(readText(hook.result.current)).toBe('let y = 2;\nlet z = 3;');
  await expect.poll(() => hasColors(hook.result.current)).toBe(true);
});
