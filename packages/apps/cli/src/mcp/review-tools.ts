import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type {
  ExportForAgent,
  FindSentRoundError,
  ListReviews,
  RepoNotFound,
  Result,
  ReviewNotFound,
} from '@pairview/core';
import { isAbsolute } from 'node:path';
import { z } from 'zod';

export interface ReviewToolDependencies {
  readonly findRepoRoot: (folder: string) => Promise<Result<string, RepoNotFound>>;
  readonly listReviews: ListReviews;
  readonly exportForAgent: ExportForAgent;
}

interface ReadRoundInput {
  readonly reviewId: string;
  readonly roundId?: string | undefined;
}

// The tools only read: an agent cannot change a review.
const READ_ONLY = Object.freeze({ readOnlyHint: true, openWorldHint: false });

const READ_ROUND_ERRORS: Readonly<Record<ReviewNotFound | FindSentRoundError, string>> =
  Object.freeze({
    'review-not-found': 'There is no review with this id. Call list_reviews to find it.',
    'no-sent-round': 'No round of this review was sent yet. The user sends it from Pairview.',
    'round-not-sent': 'This round is still being written in Pairview, so it cannot be read yet.',
    'round-not-found': 'This review has no round with this id. Call list_reviews to find it.',
  });

export function registerReviewTools(server: McpServer, tools: ReviewToolDependencies): void {
  server.registerTool(
    'list_reviews',
    {
      title: 'List Pairview reviews',
      description:
        'Lists the Pairview reviews of the git project that contains a folder, the review whose ' +
        'round was sent last first. Each review shows the branches it compares, the round being ' +
        'written, and the sent rounds with their ids and comment counts.',
      inputSchema: {
        folder: z
          .string()
          .describe('The absolute path of any folder inside the project, such as the working one.'),
      },
      annotations: READ_ONLY,
    },
    ({ folder }) => listReviewsIn(tools, folder),
  );

  server.registerTool(
    'read_round',
    {
      title: 'Read a Pairview review round',
      description:
        'Reads the comments of a sent round of a Pairview review, as Markdown grouped by file, ' +
        'with each line number and its code.',
      inputSchema: {
        reviewId: z.string().describe('The id of the review, from list_reviews.'),
        roundId: z
          .string()
          .optional()
          .describe('The id of a sent round, from list_reviews. Leave it out for the last one.'),
      },
      annotations: READ_ONLY,
    },
    (input) => readRound(tools, input),
  );
}

async function listReviewsIn(
  tools: ReviewToolDependencies,
  folder: string,
): Promise<CallToolResult> {
  if (!isAbsolute(folder)) return answerError(`Give an absolute path, not "${folder}".`);

  const repoRoot = await tools.findRepoRoot(folder);

  if (!repoRoot.ok) return answerError(`${folder} is not inside a git project.`);

  const reviews = await tools.listReviews(repoRoot.value);

  if (reviews.length === 0) return answer(`${repoRoot.value} has no Pairview reviews yet.`);

  return answer(JSON.stringify(reviews, null, 2));
}

async function readRound(
  tools: ReviewToolDependencies,
  { reviewId, roundId }: ReadRoundInput,
): Promise<CallToolResult> {
  const round = roundId === undefined ? {} : { roundId };
  const exported = await tools.exportForAgent({ reviewId, ...round });

  if (!exported.ok) return answerError(READ_ROUND_ERRORS[exported.error]);

  return answer(exported.value);
}

function answer(text: string): CallToolResult {
  return { content: [{ type: 'text', text }] };
}

function answerError(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}
