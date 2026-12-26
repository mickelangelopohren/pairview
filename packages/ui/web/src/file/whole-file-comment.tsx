import type { ReactElement } from 'react';
import { useSession } from '../review/session-context.js';
import { CommentForm } from './comment-form.js';

interface WholeFileCommentProps {
  readonly path: string;
  readonly onClose: () => void;
}

export function WholeFileComment({ path, onClose }: WholeFileCommentProps): ReactElement {
  const session = useSession();

  async function save(body: string): Promise<boolean> {
    const added = await session.addComment({ path, wholeFile: true, body });

    if (added) onClose();

    return added;
  }

  return <CommentForm place="Whole file" action="Add comment" onSave={save} onCancel={onClose} />;
}
