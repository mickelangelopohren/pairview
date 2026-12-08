import type { Comment } from '../domain/comment.js';
import type { Review } from '../domain/review.js';
import type { SentRound } from '../domain/round.js';

const MIN_FENCE_LENGTH = 3;

export function formatForAgent(review: Review, round: SentRound): string {
  const title = `# Review round ${String(round.number)}`;
  const comparison = `Compared: ${review.baseRef} ← ${review.headRef}`;
  const comments = formatComments(round.comments);
  const blocks = [title, comparison, ...comments];

  return `${blocks.join('\n\n')}\n`;
}

function formatComments(comments: readonly Comment[]): readonly string[] {
  if (comments.length === 0) return ['No comments.'];

  const paths = comments.map((comment) => comment.path);
  const sortedPaths = [...new Set(paths)].sort();

  return sortedPaths.flatMap((path) => formatFile(path, comments));
}

function formatFile(path: string, comments: readonly Comment[]): readonly string[] {
  const fileComments = comments.filter((comment) => comment.path === path);
  fileComments.sort((first, second) => first.line - second.line);

  return [`## ${path}`, ...fileComments.map(formatComment)];
}

function formatComment({ line, side, codeLine, body }: Comment): string {
  const removedLabel = side === 'old' ? ' (removed)' : '';
  const heading = `### Line ${String(line)}${removedLabel}`;

  return [heading, formatCode(codeLine), body].join('\n\n');
}

// The fence must be longer than any run of backticks in the code, or it would end early.
function formatCode(codeLine: string): string {
  const backtickRuns = codeLine.match(/`+/g) ?? [];
  const runLengths = backtickRuns.map((run) => run.length);
  const fenceLength = Math.max(MIN_FENCE_LENGTH, ...runLengths.map((length) => length + 1));
  const fence = '`'.repeat(fenceLength);

  return [fence, codeLine, fence].join('\n');
}
