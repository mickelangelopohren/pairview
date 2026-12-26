import mermaid, { MermaidError } from 'mermaid';
import type { DiagramTheme } from './diagram-theme-context.js';

export interface Drawing {
  readonly address: string;
  readonly type: string;
  readonly width: number;
  readonly height: number;
}

export type DrawingResult =
  | { readonly ok: true; readonly drawing: Drawing }
  | { readonly ok: false; readonly reason: string };

const MERMAID_THEMES = Object.freeze({ dark: 'dark', light: 'default' });

// Loaded only when a page has a diagram: see MermaidDiagram.
export async function drawDiagram(code: string, theme: DiagramTheme): Promise<DrawingResult> {
  const config = { theme: MERMAID_THEMES[theme], securityLevel: 'strict' } as const;

  try {
    const { svg, diagramType, width, height } = await mermaid.render('diagram', code, { config });
    const address = `data:image/svg+xml,${encodeURIComponent(svg)}`;

    return { ok: true, drawing: { address, type: diagramType, width, height } };
  } catch (error) {
    return { ok: false, reason: describeProblem(error) };
  }
}

function describeProblem(error: unknown): string {
  if (!(error instanceof MermaidError)) {
    console.error(error);

    return 'Mermaid could not read it.';
  }

  const { code, line, shortMessage } = error;

  if (code === 'UNSUPPORTED_DIAGRAM') return 'Its first line names no type of diagram.';
  if (code === 'SYNTAX') return `Line ${String(line)} of its code: ${shortMessage}`;

  return shortMessage;
}
