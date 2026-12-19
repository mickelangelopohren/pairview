import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ApiError } from './api-error.js';
import { HTTP_STATUS } from './http-status.js';

const TOKEN_BYTES = 32;

export function createSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

export type TokenCheck = (authorization: string | undefined) => void;

// The check throws an ApiError unless the request sends this session's token.
export function createTokenCheck(token: string): TokenCheck {
  const expectedHash = hash(`Bearer ${token}`);

  return (authorization) => {
    const receivedHash = hash(authorization ?? '');

    if (!timingSafeEqual(receivedHash, expectedHash)) throw createTokenError();
  };
}

// timingSafeEqual needs values of the same length, which hashes always are.
function hash(text: string): Buffer {
  return createHash('sha256').update(text).digest();
}

function createTokenError(): ApiError {
  return new ApiError(HTTP_STATUS.UNAUTHORIZED, {
    code: 'invalid-token',
    message: 'Open Pairview with the address shown in the terminal.',
  });
}
