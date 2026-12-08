// A problem the user can solve, shown as a message without a stack trace.
export class UserError extends Error {
  override readonly name = 'UserError';
}
