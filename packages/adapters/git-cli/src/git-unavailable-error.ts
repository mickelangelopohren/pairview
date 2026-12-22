import { getErrorCode, isAccessDenied } from './errors.js';

const PROGRAM_NOT_FOUND = 'ENOENT';

// Git itself did not start, so its message is for the user, who can fix it.
export class GitUnavailableError extends Error {
  constructor(cause: Error) {
    super(`Pairview needs git, but ${describeCause(cause)}`, { cause });
    this.name = 'GitUnavailableError';
  }
}

// The system does not say what denied access, so the message names both possible reasons.
function describeCause(cause: Error): string {
  const code = getErrorCode(cause);

  if (code === PROGRAM_NOT_FOUND) {
    return 'could not find it. Install git, then restart Pairview and your agent.';
  }

  if (isAccessDenied(cause)) {
    return (
      `the system denied access to it (${code}): your account has no permission to run git, or ` +
      `a security rule blocks it.`
    );
  }

  return `the system could not start it and gave no clear reason (${cause.message}).`;
}
