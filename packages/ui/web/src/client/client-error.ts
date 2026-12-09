// A failure with a message that can be shown to the user.
export class ClientError extends Error {
  override readonly name = 'ClientError';
}
