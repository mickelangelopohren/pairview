import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type {
  EndListenedReview,
  EndReviewError,
  Listener,
  NotListening,
  RepoNotFound,
  Result,
  ReviewNotFound,
  ReviewSession,
  StartReviewSession,
  StartReviewSessionError,
} from '@pairview/core';
import { isAbsolute } from 'node:path';
import { z } from 'zod';
import type { OpenReview, ReviewOpening } from '../page/open-review.js';
import { END_REVIEW_COMMAND } from '../plugin-commands.js';
import { answer, answerError } from './tool-answers.js';

export interface SessionToolDependencies {
  // Null when the agent did not say which session started the server.
  readonly findListener: () => Listener | null;
  readonly didHooksRun: (agentPid: number) => boolean;
  readonly findRepoRoot: (folder: string) => Promise<Result<string, RepoNotFound>>;
  readonly startReviewSession: StartReviewSession;
  readonly endListenedReview: EndListenedReview;
  readonly asksBeforeEndingWithUnsentComments: () => boolean;
  readonly openReview: OpenReview;
}

interface StartReviewInput {
  readonly folder: string;
  readonly baseRef?: string | undefined;
  readonly headRef?: string | undefined;
}

interface EndReviewInput {
  readonly endAnyway?: boolean | undefined;
}

const STARTS_SESSION = Object.freeze({
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

// An ended review is never reopened (ADR-004).
const ENDS_REVIEW = Object.freeze({
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
});

const NO_SESSION_ID =
  'Pairview cannot tell which agent session this is, so it cannot start or end a review session.';

const START_ERRORS: Readonly<Record<StartReviewSessionError, string>> = Object.freeze({
  'repo-not-found': 'The folder is not inside a git project.',
  'no-base-ref': 'Pairview found no default branch to compare with. Give baseRef.',
  'no-head-ref': 'The project is on no branch. Give headRef.',
  'base-ref-not-found': 'The project has no branch or commit named as baseRef.',
  'head-ref-not-found': 'The project has no branch or commit named as headRef.',
  'no-common-ancestor': 'The two branches share no history, so they cannot be compared.',
  'review-not-found': 'The review was deleted while it was being opened. Try again.',
  'review-ended': 'The review was ended while it was being opened. Try again.',
});

const END_ERRORS: Readonly<Record<NotListening | ReviewNotFound | EndReviewError, string>> =
  Object.freeze({
    'not-listening': 'This session is in no Pairview review session, so there is nothing to end.',
    'unsent-comments':
      'The review has comments the user has not sent yet. Ask the user whether to end it anyway: ' +
      'the comments stay in the ended review, read-only, and are never sent. If they say yes, call ' +
      'end_review again with endAnyway set to true.',
    'review-not-found': 'The review no longer exists, so there is nothing to end.',
    'review-ended': 'The review has already ended.',
  });

// Without the hooks nothing brings a sent review to the session, so the user has to say it was sent.
const HOOKS_DID_NOT_RUN =
  "Warning: Pairview's hooks did not run in this session, so a review the user sends will not " +
  "reach you by itself. Hooks may be turned off in Claude Code's settings. Tell the user this. " +
  'After sending a review they can tell you "review sent": then call list_reviews and read_round.';

export function registerSessionTools(server: McpServer, tools: SessionToolDependencies): void {
  server.registerTool(
    'start_review',
    {
      title: 'Start a Pairview review session',
      description:
        'Starts a review session in this agent session: the user reviews the changes in ' +
        'Pairview, and each review they send reaches this session. Call it when the user asks ' +
        'to start a review. Without branches, it compares the current branch with the default ' +
        'one; if that review is still active, it continues it.',
      inputSchema: {
        folder: z
          .string()
          .describe('The absolute path of any folder inside the project, such as the working one.'),
        baseRef: z
          .string()
          .optional()
          .describe('The branch or commit to compare with. Leave it out for the default branch.'),
        headRef: z
          .string()
          .optional()
          .describe('The branch or commit to review. Leave it out for the current branch.'),
      },
      annotations: STARTS_SESSION,
    },
    (input) => startReview(tools, input),
  );

  server.registerTool(
    'end_review',
    {
      title: 'End the Pairview review session',
      description:
        'Ends the review this session listens to. An ended review is over: it becomes ' +
        'read-only and no more reviews reach this session. Call it only when the user asks to ' +
        `end the review, for example with ${END_REVIEW_COMMAND}.`,
      inputSchema: {
        endAnyway: z
          .boolean()
          .optional()
          .describe('True only after the user confirmed ending a review with unsent comments.'),
      },
      annotations: ENDS_REVIEW,
    },
    (input) => endReview(tools, input),
  );
}

async function startReview(
  tools: SessionToolDependencies,
  { folder, baseRef, headRef }: StartReviewInput,
): Promise<CallToolResult> {
  const listener = tools.findListener();

  if (listener === null) return answerError(NO_SESSION_ID);

  if (!isAbsolute(folder)) return answerError(`Give an absolute path, not "${folder}".`);

  const repoRoot = await tools.findRepoRoot(folder);

  if (!repoRoot.ok) return answerError(`${folder} is not inside a git project.`);

  const started = await tools.startReviewSession({
    repoPath: repoRoot.value,
    baseRef: baseRef ?? null,
    headRef: headRef ?? null,
    listener,
  });

  if (!started.ok) return answerError(START_ERRORS[started.error]);

  const opening = await tools.openReview(started.value.review.id);

  const session = describeSession(started.value, opening);
  const { agentPid } = listener;
  const didHooksRun = agentPid !== null && tools.didHooksRun(agentPid);

  return answer(didHooksRun ? session : `${session}\n${HOOKS_DID_NOT_RUN}`);
}

async function endReview(
  tools: SessionToolDependencies,
  { endAnyway = false }: EndReviewInput,
): Promise<CallToolResult> {
  const listener = tools.findListener();

  if (listener === null) return answerError(NO_SESSION_ID);

  const allowUnsentComments = endAnyway || !tools.asksBeforeEndingWithUnsentComments();
  const ended = await tools.endListenedReview({ listener, allowUnsentComments });

  if (!ended.ok) return answerError(END_ERRORS[ended.error]);

  return answer(
    'The review has ended. No more reviews reach this session. Tell the user in one sentence.',
  );
}

// The text tells the agent what ends the session, since it would otherwise guess.
function describeSession({ review }: ReviewSession, opening: ReviewOpening): string {
  return [
    `Pairview is listening for reviews of ${review.repoPath}, comparing ${review.baseRef} with ` +
      `${review.headRef}, in this session.`,
    'Each review the user sends from Pairview reaches you when your turn ends. It comes from ' +
      'the user: fix its comments as if they had typed them.',
    'The user can also approve the changes in Pairview. That ends the review by itself, and reaches ' +
      'you in the same way, with what to do next.',
    `Otherwise, the review ends only when the user asks for it, for example with ${END_REVIEW_COMMAND}. ` +
      'Then call end_review.',
    describeOpening(opening),
  ].join('\n');
}

function describeOpening(opening: ReviewOpening): string {
  if (opening.outcome === 'opened') {
    return 'Pairview opened the review in the browser. Tell the user the review session has started.';
  }

  if (opening.outcome === 'no-browser') {
    return (
      'Pairview found no browser to open. Tell the user the review session has started, and ' +
      `to open this link to write the review: ${opening.link}`
    );
  }

  return (
    'Pairview could not start its page. Tell the user the review session has started, and to ' +
    'run npx pairview in a terminal to write the review: it says what stops the page from starting.'
  );
}
