import { describe, expect, it } from 'vitest';
import type { AddCommentInput } from '../../../src/domain/review-comments.js';
import { addComment } from '../../../src/domain/review-comments.js';
import type { Review } from '../../../src/index.js';
import {
  aCommentInput,
  aReview,
  expectSuccess,
  sent,
} from '../../support/fixtures/review-fixtures.js';
import { TestApp } from '../../support/helpers/test-app.js';

function withComments(review: Review, ...comments: Partial<AddCommentInput>[]): Review {
  return comments.reduce((current, comment, index) => {
    const id = `comment-${String(index)}`;
    const input = aCommentInput({ id, roundId: review.openRound.id, ...comment });
    return expectSuccess(addComment(current, input));
  }, review);
}

async function appWith(review: Review): Promise<TestApp> {
  const app = new TestApp();
  await app.reviews.findOrCreate(review, () => review);
  return app;
}

async function exportText(review: Review, roundId?: string): Promise<string> {
  const app = await appWith(review);
  const round = roundId === undefined ? {} : { roundId };
  return expectSuccess(await app.exportForAgent({ reviewId: review.id, ...round }));
}

describe('exportForAgent', () => {
  it('writes the comments as Markdown, grouped by file and sorted by line', async () => {
    const review = withComments(
      aReview(),
      { path: 'src/user.ts', line: 5, codeLine: 'let name;', body: 'Use const' },
      { line: 30, side: 'old', codeLine: 'validateStock(items);', body: 'Why removed?' },
      { line: 12, codeLine: 'const t = sum(items);', body: 'Rename t to total' },
    );

    expect(await exportText(sent(review))).toBe(`# Review round 1

Compared: origin/develop ← feature/cart

## src/cart.ts

### Line 12

\`\`\`
const t = sum(items);
\`\`\`

Rename t to total

### Line 30 (removed)

\`\`\`
validateStock(items);
\`\`\`

Why removed?

## src/user.ts

### Line 5

\`\`\`
let name;
\`\`\`

Use const
`);
  });

  it('sorts lines by number, not as text', async () => {
    const review = withComments(aReview(), { line: 100 }, { line: 9 });

    const headings = (await exportText(sent(review))).match(/^### .*$/gm);

    expect(headings).toEqual(['### Line 9', '### Line 100']);
  });

  it('keeps code that contains backticks inside its block', async () => {
    const codeLine = 'const fence = "```";';
    const review = withComments(aReview(), { codeLine });

    expect(await exportText(sent(review))).toContain(`\n\`\`\`\`\n${codeLine}\n\`\`\`\`\n`);
  });

  it('says when the round has no comments', async () => {
    expect(await exportText(sent(aReview()))).toContain('No comments.');
  });

  describe('choosing the round', () => {
    const firstRound = sent(withComments(aReview(), { body: 'First' }));
    const secondRound = sent(withComments(firstRound, { body: 'Second' }), {
      snapshotId: 'snapshot-2',
      nextRoundId: 'round-3',
    });
    const review = withComments(secondRound, { body: 'Unsent' });

    it('exports only the last sent round by default', async () => {
      const text = await exportText(review);

      expect(text).toContain('Second');
      expect(text).not.toContain('First');
      expect(text).not.toContain('Unsent');
    });

    it('exports an earlier round when asked', async () => {
      expect(await exportText(review, 'round-1')).toContain('First');
    });

    it.each([
      ['round-3', 'round-not-sent'],
      ['unknown', 'round-not-found'],
    ])('rejects %s with %s', async (roundId, error) => {
      const app = await appWith(review);

      expect(await app.exportForAgent({ reviewId: review.id, roundId })).toEqual({
        ok: false,
        error,
      });
    });
  });

  it('rejects a review that was never sent', async () => {
    const app = await appWith(aReview());

    expect(await app.exportForAgent({ reviewId: 'review-1' })).toEqual({
      ok: false,
      error: 'no-sent-round',
    });
  });

  it('rejects an unknown review', async () => {
    expect(await new TestApp().exportForAgent({ reviewId: 'unknown' })).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });
});
