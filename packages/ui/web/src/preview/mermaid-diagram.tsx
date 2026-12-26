import { useContext, useEffect, useState, type ReactElement } from 'react';
import { Loading } from '../common/loading.js';
import { DiagramThemeContext } from './diagram-theme-context.js';
import type { Drawing } from './draw-diagram.js';

interface MermaidDiagramProps {
  readonly code: string;
}

interface DiagramState {
  readonly code: string;
  readonly drawing: Drawing | null;
  readonly problem: string | null;
}

const NOT_LOADED =
  'This diagram could not be loaded. Check that Pairview is running, then reload the page.';
const NOT_SHOWN = 'This diagram could not be shown.';

export function MermaidDiagram({ code }: MermaidDiagramProps): ReactElement {
  const theme = useContext(DiagramThemeContext);
  const [state, setState] = useState<DiagramState | null>(null);

  useEffect(() => {
    let isCurrent = true;

    function finish(result: Omit<DiagramState, 'code'>): void {
      if (isCurrent) setState({ code, ...result });
    }

    async function draw(): Promise<void> {
      // Mermaid is large, so the page gets it only when there is a diagram.
      const { drawDiagram } = await import('./draw-diagram.js');
      const result = await drawDiagram(code, theme);

      if (result.ok) finish({ drawing: result.drawing, problem: null });
      else finish({ drawing: null, problem: `This diagram has a problem. ${result.reason}` });
    }

    draw().catch((error: unknown) => {
      console.error(error);
      finish({ drawing: null, problem: NOT_LOADED });
    });

    return () => {
      isCurrent = false;
    };
  }, [code, theme]);

  // After a change of theme, the old drawing stays until the new one is ready.
  if (state?.code !== code) return <Loading label="Drawing the diagram…" />;

  const { drawing, problem } = state;

  if (drawing === null) {
    return (
      <>
        <p className="diagram-problem error">{problem}</p>
        <pre>
          <code>{code}</code>
        </pre>
      </>
    );
  }

  // As an image, nothing in the drawing can run, load anything, or change how the page looks.
  return (
    <div className="diagram">
      <img
        src={drawing.address}
        alt={`Mermaid diagram: ${drawing.type}`}
        width={drawing.width}
        height={drawing.height}
        draggable={false}
        onError={() => {
          setState({ code, drawing: null, problem: NOT_SHOWN });
        }}
      />
    </div>
  );
}
