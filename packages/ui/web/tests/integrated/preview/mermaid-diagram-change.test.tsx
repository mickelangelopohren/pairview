import { expect, it } from 'vitest';
import { render } from 'vitest-browser-react';
import {
  DiagramThemeContext,
  type DiagramTheme,
} from '../../../src/preview/diagram-theme-context.js';
import { MermaidDiagram } from '../../../src/preview/mermaid-diagram.js';

function createDiagram(code: string, theme: DiagramTheme = 'dark') {
  return (
    <DiagramThemeContext value={theme}>
      <MermaidDiagram code={code} />
    </DiagramThemeContext>
  );
}

it('shows no old drawing while new code is drawn', async () => {
  const screen = await render(createDiagram('flowchart LR\n  Old'));
  await expect.element(screen.getByRole('img')).toBeInTheDocument();

  await screen.rerender(createDiagram('flowchart LR\n  New'));

  const image = screen.container.querySelector('img');
  expect(image === null || image.src.includes('New')).toBe(true);
  await expect
    .element(screen.getByRole('img'))
    .toHaveAttribute('src', expect.stringContaining('New'));
});

it('draws again when the theme changes', async () => {
  const code = 'flowchart LR\n  Same';
  const screen = await render(createDiagram(code, 'dark'));
  await expect.element(screen.getByRole('img')).toBeInTheDocument();
  const darkAddress = screen.container.querySelector('img')?.src;

  await screen.rerender(createDiagram(code, 'light'));

  await expect.poll(() => screen.container.querySelector('img')?.src).not.toBe(darkAddress);
});
