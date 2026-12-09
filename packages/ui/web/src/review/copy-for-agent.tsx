import { useState, type ReactElement } from 'react';
import { useSession } from './session-context.js';

const SHOW_COPIED_MS = 2000;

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
      {isCopied ? 'Copied ✓' : 'Copy for agent'}
    </button>
  );
}
