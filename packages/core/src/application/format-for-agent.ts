import { getLastLine, type Comment, type LineComment } from '../domain/comment.js';
import type { Review } from '../domain/review.js';
import type { SentRound } from '../domain/round.js';

const MIN_FENCE_LENGTH = 3;

export function formatForAgent(review: Review, round: SentRound): string {
  const title = `# Review round ${String(round.number)}`;
  const project = `Project: ${getProjectName(review.repoPath)}`;
  const comparison = `Compared: ${review.baseRef} ← ${review.headRef}`;
  const comments = formatComments(round.comments);
  const blocks = [title, `${project}\n${comparison}`, ...comments];

  return `${blocks.join('\n\n')}\n`;
}

// Windows paths use backslashes.
function getProjectName(repoPath: string): string {
  return repoPath.split(/[\\/]/).at(-1) ?? repoPath;
}

function formatComments(comments: readonly Comment[]): readonly string[] {
  if (comments.length === 0) return ['No comments.'];

  const paths = comments.map((comment) => comment.path);
  const sortedPaths = [...new Set(paths)].sort();

  return sortedPaths.flatMap((path) => formatFile(path, comments));
}

function formatFile(path: string, comments: readonly Comment[]): readonly string[] {
  const fileComments = comments.filter((comment) => comment.path === path);
  const onWholeFile = fileComments.filter((comment) => comment.wholeFile);
  const onLines = fileComments.filter((comment) => !comment.wholeFile);
  onLines.sort((first, second) => first.line - second.line);

  return [
    `## ${path}`,
    ...onWholeFile.map(({ body }) => `### Whole file\n\n${body}`),
    ...onLines.map(formatLineComment),
  ];
}

function formatLineComment(comment: LineComment): string {
  const { side, codeLines, body } = comment;
  const removedLabel = side === 'old' ? ' (removed)' : '';
  const heading = `### ${formatLines(comment)}${removedLabel}`;
  const code = codeLines.join('\n');

  return [heading, formatCode(code), body].join('\n\n');
}

function formatLines(comment: LineComment): string {
  const firstLine = String(comment.line);
  const lastLine = String(getLastLine(comment));

  if (firstLine === lastLine) return `Line ${firstLine}`;

  return `Lines ${firstLine} to ${lastLine}`;
}

// The fence must be longer than any run of backticks in the code, or it would end early.
function formatCode(code: string): string {
  const backtickRuns = code.match(/`+/g) ?? [];
  const runLengths = backtickRuns.map((run) => run.length);
  const fenceLength = Math.max(MIN_FENCE_LENGTH, ...runLengths.map((length) => length + 1));
  const fence = '`'.repeat(fenceLength);

  return [fence, code, fence].join('\n');
}
