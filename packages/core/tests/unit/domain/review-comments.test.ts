import { describe, expect, it } from 'vitest';
import { addComment, deleteComment, editComment } from '../../../src/domain/review-comments.js';
import {
  aCommentInput,
  aReview,
  aReviewWithComment,
  COMMENTED_AT,
  EDITED_AT,
  ended,
  expectSuccess,
  sent,
} from '../../support/fixtures/review-fixtures.js';

const BLANK_BODIES = ['', '   ', '\n\t'];

describe('addComment', () => {
  it('adds the comment to the open round', () => {
    const review = expectSuccess(addComment(aReview(), aCommentInput()));

    expect(review.openRound.comments).toEqual([
      {
        id: 'comment-1',
        path: 'src/cart.ts',
        side: 'new',
        line: 12,
        codeLines: ['const t = sum(items);'],
        body: 'Rename t to total',
        createdAt: COMMENTED_AT,
        updatedAt: COMMENTED_AT,
      },
    ]);
  });

  it('keeps the existing comments', () => {
    const review = expectSuccess(
      addComment(aReviewWithComment(), aCommentInput({ id: 'comment-2' })),
    );

    expect(review.openRound.comments.map(({ id }) => id)).toEqual(['comment-1', 'comment-2']);
  });

  it.each(BLANK_BODIES)('rejects the blank body %j', (body) => {
    expect(addComment(aReview(), aCommentInput({ body }))).toEqual({
      ok: false,
      error: 'blank-comment',
    });
  });

  it('rejects a comment on a sent round', () => {
    expect(addComment(sent(aReview()), aCommentInput({ roundId: 'round-1' }))).toEqual({
      ok: false,
      error: 'round-already-sent',
    });
  });

  it('rejects a comment on an unknown round', () => {
    expect(addComment(aReview(), aCommentInput({ roundId: 'unknown' }))).toEqual({
      ok: false,
      error: 'round-not-found',
    });
  });

  it('does not modify the original review', () => {
    const review = aReview();

    addComment(review, aCommentInput());

    expect(review).toEqual(aReview());
  });
});

describe('editComment', () => {
  const edit = { commentId: 'comment-1', body: 'Rename t to cartTotal', editedAt: EDITED_AT };

  it('changes the body and the update time', () => {
    const review = aReviewWithComment();
    const edited = expectSuccess(editComment(review, edit));

    expect(edited.openRound.comments).toEqual([
      { ...review.openRound.comments[0], body: 'Rename t to cartTotal', updatedAt: EDITED_AT },
    ]);
  });

  it('leaves other comments unchanged', () => {
    const review = expectSuccess(
      addComment(aReviewWithComment(), aCommentInput({ id: 'comment-2' })),
    );
    const edited = expectSuccess(editComment(review, edit));

    expect(edited.openRound.comments[1]).toEqual(review.openRound.comments[1]);
  });

  it.each(BLANK_BODIES)('rejects the blank body %j', (body) => {
    expect(editComment(aReviewWithComment(), { ...edit, body })).toEqual({
      ok: false,
      error: 'blank-comment',
    });
  });

  it('rejects a comment that was already sent', () => {
    expect(editComment(sent(aReviewWithComment()), edit)).toEqual({
      ok: false,
      error: 'round-already-sent',
    });
  });

  it('rejects an unknown comment', () => {
    expect(editComment(aReview(), edit)).toEqual({ ok: false, error: 'comment-not-found' });
  });
});

describe('deleteComment', () => {
  it('removes only that comment', () => {
    const review = expectSuccess(
      addComment(aReviewWithComment(), aCommentInput({ id: 'comment-2' })),
    );
    const remaining = expectSuccess(deleteComment(review, 'comment-1'));

    expect(remaining.openRound.comments.map(({ id }) => id)).toEqual(['comment-2']);
  });

  it('rejects a comment that was already sent', () => {
    expect(deleteComment(sent(aReviewWithComment()), 'comment-1')).toEqual({
      ok: false,
      error: 'round-already-sent',
    });
  });

  it('rejects an unknown comment', () => {
    expect(deleteComment(aReview(), 'unknown')).toEqual({ ok: false, error: 'comment-not-found' });
  });
});

describe('a review that has ended', () => {
  it('rejects a new comment', () => {
    const result = addComment(ended(aReview()), aCommentInput());

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });

  it('rejects editing an unsent comment', () => {
    const edit = { commentId: 'comment-1', body: 'Name it', editedAt: EDITED_AT };

    const result = editComment(ended(aReviewWithComment()), edit);

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });

  it('rejects deleting an unsent comment', () => {
    const result = deleteComment(ended(aReviewWithComment()), 'comment-1');

    expect(result).toEqual({ ok: false, error: 'review-ended' });
  });
});
