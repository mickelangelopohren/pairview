// Asks before doing something that would discard a comment still being written inside the element.
export function confirmLosingDraft(element: ParentNode): boolean {
  const fields = [...element.querySelectorAll<HTMLTextAreaElement>('.note textarea')];
  const hasDraft = fields.some((field) => field.value !== field.dataset.initial);

  return !hasDraft || window.confirm('Discard the comment you are writing?');
}
