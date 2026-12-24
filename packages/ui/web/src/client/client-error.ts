// A failure with a message that can be shown to the user.
export class ClientError extends Error {
  override readonly name = 'ClientError';
}

// Pairview no longer answers, so nothing else in the page can work.
export class PairviewClosedError extends ClientError {}
