import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { Loading } from '../common/loading.js';
import type { MarkdownPreviewProps } from './markdown-preview.js';

type LoadPreview = () => Promise<ComponentType<MarkdownPreviewProps>>;

interface LazyMarkdownPreviewProps extends MarkdownPreviewProps {
  readonly loadPreview?: LoadPreview;
}

interface LoadState {
  readonly Preview: ComponentType<MarkdownPreviewProps> | null;
  readonly failed: boolean;
}

const LOADING: LoadState = Object.freeze({ Preview: null, failed: false });

// The Markdown library is large, so the page gets it only when a preview opens.
export function LazyMarkdownPreview(props: LazyMarkdownPreviewProps): ReactElement {
  const { diff, loadPreview = loadMarkdownPreview } = props;
  const [{ Preview, failed }, setState] = useState(LOADING);

  useEffect(() => {
    let isCurrent = true;

    function finish(state: LoadState): void {
      if (isCurrent) setState(state);
    }

    loadPreview().then(
      (Loaded) => {
        finish({ Preview: Loaded, failed: false });
      },
      (error: unknown) => {
        console.error(error);
        finish({ Preview: null, failed: true });
      },
    );

    return () => {
      isCurrent = false;
    };
  }, [loadPreview]);

  if (failed) {
    return (
      <p className="file-message error">
        The preview could not be loaded. Check that Pairview is running, then reload the page.
      </p>
    );
  }

  return Preview === null ? <Loading label="Loading preview…" /> : <Preview diff={diff} />;
}

async function loadMarkdownPreview(): Promise<ComponentType<MarkdownPreviewProps>> {
  const { MarkdownPreview } = await import('./markdown-preview.js');

  return MarkdownPreview;
}
