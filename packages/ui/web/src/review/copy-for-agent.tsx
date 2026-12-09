import { useState, type ReactElement } from 'react';
import { SteadyLabel } from '../common/steady-label.js';
import { useSession } from './session-context.js';

const SHOW_COPIED_MS = 2000;
const COPY_LABELS = Object.freeze(['Copy for agent', 'Copied ✓'] as const);

export function CopyForAgent(): ReactElement {
  const session = useSession();
  const [isCopied, setIsCopied] = useState(false);

  async function copy(): Promise<void> {
    const copied = await session.copyForAgent((text) => navigator.clipboard.writeText(text));

    if (!copied) return;

    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
    }, SHOW_COPIED_MS);
  }

  return (
    <button
      type="button"
      title="Copy the comments of the last sent round"
      onClick={() => {
        void copy();
      }}
    >
      <SteadyLabel labels={COPY_LABELS} shown={isCopied ? 'Copied ✓' : 'Copy for agent'} />
    </button>
  );
}
