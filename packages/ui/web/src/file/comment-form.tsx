import { useState, type KeyboardEvent, type ReactElement } from 'react';

interface CommentFormProps {
  // What the comment is about, such as its lines.
  readonly place: string;
  readonly action: string;
  readonly initialBody?: string;
  readonly onSave: (body: string) => Promise<boolean>;
  readonly onCancel: () => void;
}

export function CommentForm(props: CommentFormProps): ReactElement {
  const { place, action, initialBody = '', onSave, onCancel } = props;
  const [body, setBody] = useState(initialBody);
  const [isSaving, setIsSaving] = useState(false);
  const canSave = body.trim() !== '' && !isSaving;

  async function save(): Promise<void> {
    setIsSaving(true);
    const saved = await onSave(body);

    if (!saved) setIsSaving(false);
  }

  function handleKeys(event: KeyboardEvent): void {
    const isSubmit = event.key === 'Enter' && (event.ctrlKey || event.metaKey);

    if (isSubmit && canSave) void save();
  }

  return (
    <div className="note">
      <small>{place}</small>
      <textarea
        autoFocus
        value={body}
        placeholder="Write a comment"
        aria-label="Comment"
        data-initial={initialBody}
        onKeyDown={handleKeys}
        onChange={(event) => {
          setBody(event.target.value);
        }}
      />
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={!canSave}
          title="Ctrl+Enter"
          onClick={() => {
            void save();
          }}
        >
          {action}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
