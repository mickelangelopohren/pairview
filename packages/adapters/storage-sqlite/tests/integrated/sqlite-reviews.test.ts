import { fail, succeed, type Comment, type Review } from '@pairview/core';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  aComment,
  anEndedReview,
  aReview,
  aSentReview,
  TARGET,
} from '../support/fixtures/storage-fixtures.js';
import { createDatabasePath, openStorage } from '../support/helpers/temp-database.js';

function addComment(review: Review, id: string): Review {
  const comments = [...review.openRound.comments, aComment(id)];

  return { ...review, openRound: { ...review.openRound, comments } };
}

// Leaves a read transaction open, as another process reading the review would.
function startReading(path: string): DatabaseSync {
  const reader = new DatabaseSync(path);
  reader.exec('BEGIN');
  reader.prepare('SELECT data FROM reviews').all();

  onTestFinished(() => {
    reader.exec('COMMIT');
    reader.close();
  });

  return reader;
}

describe('findById', () => {
  it('finds nothing when the review does not exist', async () => {
    const { reviews } = openStorage();

    expect(await reviews.findById('unknown')).toBeNull();
  });

  it('returns the review exactly as it was saved', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aSentReview);

    expect(await reviews.findById('review-1')).toStrictEqual(aSentReview());
  });

  describe('with comments on a whole file', () => {
    const wholeFile: Comment = {
      id: 'comment-whole',
      path: 'logo.png',
      wholeFile: true,
      body: 'Too dark',
      createdAt: new Date('2026-01-01T10:05:00Z'),
      updatedAt: new Date('2026-01-01T10:06:00Z'),
    };

    // One was sent, the other was not.
    function aReviewOfWholeFiles(): Review {
      const { openRound, sentRounds, ...review } = aSentReview();
      const comments = [aComment('comment-2'), wholeFile];

      return {
        ...review,
        openRound: { ...openRound, comments },
        sentRounds: sentRounds.map((round) => ({ ...round, comments })),
      };
    }

    it('returns the review exactly as it was saved', async () => {
      const { reviews } = openStorage();
      await reviews.findOrCreate(TARGET, aReviewOfWholeFiles);

      expect(await reviews.findById('review-1')).toStrictEqual(aReviewOfWholeFiles());
    });

    it('stores what Pairview 0.3.2 can read, with a note for the agent', async () => {
      const path = createDatabasePath();
      const { reviews } = openStorage(path);
      await reviews.findOrCreate(TARGET, aReviewOfWholeFiles);
      const database = new DatabaseSync(path);
      onTestFinished(() => {
        database.close();
      });

      const row = database.prepare('SELECT data FROM reviews').get();
      const stored = JSON.parse(String(row?.data)) as Review;

      const note = '(This comment is about the whole file, not a line.)';
      const readable = { side: 'new', line: 1, codeLines: [note], body: 'Too dark' };
      expect(stored.openRound.comments[1]).toMatchObject(readable);
      expect(stored.sentRounds[0]?.comments[1]).toMatchObject(readable);
    });
  });

  it('reads a review saved before approvals existed as not approved', async () => {
    const path = createDatabasePath();
    const { reviews } = openStorage(path);
    await reviews.findOrCreate(TARGET, anEndedReview);
    const database = new DatabaseSync(path);
    database.exec("UPDATE reviews SET data = json_remove(data, '$.approval')");
    database.close();

    expect(await reviews.findById('review-1')).toStrictEqual(anEndedReview());
  });

  it('rejects when the database is closed', async () => {
    const storage = openStorage();
    storage.close();

    await expect(storage.reviews.findById('review-1')).rejects.toThrow();
  });
});

describe('findByRepo', () => {
  it('finds nothing for a project with no reviews', async () => {
    const { reviews } = openStorage();

    expect(await reviews.findByRepo(TARGET.repoPath)).toEqual([]);
  });

  it('finds every review of the project, exactly as saved', async () => {
    const { reviews } = openStorage();
    const otherBranch = aReview({ id: 'review-2', headRef: 'feature/other' });
    await reviews.findOrCreate(TARGET, aSentReview);
    await reviews.findOrCreate(otherBranch, () => otherBranch);

    const found = await reviews.findByRepo(TARGET.repoPath);

    expect(found).toHaveLength(2);
    expect(found).toContainEqual(aSentReview());
    expect(found).toContainEqual(otherBranch);
  });

  it('leaves out the reviews of other projects', async () => {
    const { reviews } = openStorage();
    const otherProject = aReview({ id: 'review-2', repoPath: '/projects/blog' });
    await reviews.findOrCreate(otherProject, () => otherProject);

    expect(await reviews.findByRepo(TARGET.repoPath)).toEqual([]);
  });
});

describe('findOrCreate', () => {
  it('returns the existing review of the same target', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aReview);
    const create = vi.fn(() => aReview({ id: 'review-2' }));

    const review = await reviews.findOrCreate(TARGET, create);

    expect(review).toEqual(aReview());
    expect(create).not.toHaveBeenCalled();
  });

  it.each([{ repoPath: '/projects/blog' }, { baseRef: 'origin/main' }, { headRef: 'fix/tax' }])(
    'creates another review when the target differs by %j',
    async (difference) => {
      const { reviews } = openStorage();
      const otherReview = aReview({ id: 'review-2', ...difference });
      await reviews.findOrCreate(TARGET, aReview);

      const review = await reviews.findOrCreate(otherReview, () => otherReview);

      expect(review.id).toBe('review-2');
    },
  );

  it('creates a new review when the review of the same target has ended', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, anEndedReview);

    const review = await reviews.findOrCreate(TARGET, () => aReview({ id: 'review-2' }));

    expect(review.id).toBe('review-2');
    expect(await reviews.findByRepo(TARGET.repoPath)).toHaveLength(2);
  });

  it('creates one review when two connections open the same target', async () => {
    const path = createDatabasePath();
    const first = openStorage(path);
    const second = openStorage(path);

    const [created, found] = await Promise.all([
      first.reviews.findOrCreate(TARGET, aReview),
      second.reviews.findOrCreate(TARGET, () => aReview({ id: 'review-2' })),
    ]);

    expect(found).toEqual(created);
  });
});

describe('update', () => {
  it('saves and returns the changed review', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aReview);

    const result = await reviews.update('review-1', (review) =>
      succeed(addComment(review, 'comment-1')),
    );

    const expectedReview = addComment(aReview(), 'comment-1');
    expect(result).toEqual({ ok: true, value: expectedReview });
    expect(await reviews.findById('review-1')).toStrictEqual(expectedReview);
  });

  it('saves nothing when the change fails', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aReview);

    expect(await reviews.update('review-1', () => fail('blank-comment'))).toEqual({
      ok: false,
      error: 'blank-comment',
    });
    expect(await reviews.findById('review-1')).toEqual(aReview());
  });

  it('keeps working after a change throws', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aReview);
    const explode = (): never => {
      throw new Error('Unexpected');
    };

    await expect(reviews.update('review-1', explode)).rejects.toThrow('Unexpected');

    const result = await reviews.update('review-1', (review) => succeed(review));
    expect(result.ok).toBe(true);
  });

  it('returns an ended review exactly as it was saved', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, aReview);

    await reviews.update('review-1', () => succeed(anEndedReview()));

    expect(await reviews.findById('review-1')).toStrictEqual(anEndedReview());
  });

  it('returns an approved review exactly as it was saved', async () => {
    const { reviews } = openStorage();
    const approvedReview = anEndedReview({ approval: { message: 'Open the PR' } });
    await reviews.findOrCreate(TARGET, aReview);

    await reviews.update('review-1', () => succeed(approvedReview));

    expect(await reviews.findById('review-1')).toStrictEqual(approvedReview);
  });

  it('refuses a second active review of the same target', async () => {
    const { reviews } = openStorage();
    await reviews.findOrCreate(TARGET, anEndedReview);
    await reviews.findOrCreate(TARGET, () => aReview({ id: 'review-2' }));

    const reactivate = reviews.update('review-1', () => succeed(aReview()));

    await expect(reactivate).rejects.toThrow('UNIQUE');
  });

  it('rejects an unknown review', async () => {
    const { reviews } = openStorage();

    expect(await reviews.update('unknown', (review) => succeed(review))).toEqual({
      ok: false,
      error: 'review-not-found',
    });
  });

  it('changes only that review', async () => {
    const { reviews } = openStorage();
    const otherReview = aReview({ id: 'review-2', headRef: 'fix/tax' });
    await reviews.findOrCreate(TARGET, aReview);
    await reviews.findOrCreate(otherReview, () => otherReview);

    await reviews.update('review-1', (review) => succeed(addComment(review, 'comment-1')));

    expect(await reviews.findById('review-2')).toEqual(otherReview);
  });

  it('loses nothing when many changes happen at once', async () => {
    const path = createDatabasePath();
    const first = openStorage(path);
    const second = openStorage(path);
    const ids = Array.from({ length: 50 }, (_, index) => `comment-${String(index)}`);
    await first.reviews.findOrCreate(TARGET, aReview);

    const updates = ids.map((id, index) => {
      const { reviews } = index % 2 === 0 ? first : second;

      return reviews.update('review-1', (review) => succeed(addComment(review, id)));
    });
    await Promise.all(updates);

    const review = await first.reviews.findById('review-1');
    expect(review?.openRound.comments.map(({ id }) => id).sort()).toEqual(ids.sort());
  });

  it('saves a change while another connection is reading', async () => {
    const path = createDatabasePath();
    const { reviews } = openStorage(path, { lockTimeoutMs: 0 });
    await reviews.findOrCreate(TARGET, aReview);
    const reader = startReading(path);

    const result = await reviews.update('review-1', (review) => succeed(addComment(review, 'c-1')));

    expect(result.ok).toBe(true);
    expect(reader.prepare('SELECT count(*) AS count FROM reviews').get()).toEqual({ count: 1 });
  });

  it('locks out other connections until the change is saved', async () => {
    const path = createDatabasePath();
    const first = openStorage(path);
    const second = openStorage(path, { lockTimeoutMs: 0 });
    await first.reviews.findOrCreate(TARGET, aReview);
    let competingUpdate: Promise<unknown> = Promise.resolve();

    await first.reviews.update('review-1', (review) => {
      competingUpdate = second.reviews.update('review-1', (other) => succeed(other));
      competingUpdate.catch(() => undefined);

      return succeed(review);
    });

    await expect(competingUpdate).rejects.toThrow('database is locked');
  });
});
