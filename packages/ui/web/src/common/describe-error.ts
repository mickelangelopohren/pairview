import { ClientError } from '../client/client-error.js';

export function describeError(error: unknown): string {
  if (error instanceof ClientError) return error.message;

  console.error(error);

  return 'Something went wrong. The browser console has the details.';
}
