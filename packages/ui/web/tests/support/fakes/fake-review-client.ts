import type { ChangedFilesResponse, LoadedReviewResponse, ReviewResponse } from '@pairview/shared';
import type { ReviewClient } from '../../../src/client/review-client.js';
import {
  createApprovedReview,
  createEndedReview,
  createFile,
  createReview,
} from '../fixtures/review-fixtures.js';

export const ASKS_ALWAYS = Object.freeze({
  askBeforeEnding: true,
  askBeforeEndingWithUnsentComments: true,
});

const unused = (): never => {
  throw new Error('Not expected in this test');
};

export function loadReview(review: ReviewResponse): LoadedReviewResponse {
  return { review, snapshot: { id: 'snapshot-1', takenAt: '2026-01-01T00:00:00.000Z' } };
}

export function createFakeClient(changes: Partial<ReviewClient> = {}): ReviewClient {
  const files: ChangedFilesResponse = [createFile()];

  return {
    getProjectsFolder: unused,
    changeProjectsFolder: unused,
    getSettings: () => Promise.resolve(ASKS_ALWAYS),
    changeSettings: (changes) => Promise.resolve({ ...ASKS_ALWAYS, ...changes }),
    getStatus: () => Promise.resolve({ closing: false }),
    listProjects: unused,
    listRefs: unused,
    findLastApproval: () => Promise.resolve({ message: '' }),
    findReviewTarget: unused,
    openReview: () => Promise.resolve(loadReview(createReview())),
    refreshReview: () => Promise.resolve(loadReview(createReview())),
    getChangedFiles: () => Promise.resolve(files),
    getFileDiff: unused,
    getFileBytes: unused,
    setViewed: () => Promise.resolve(createReview()),
    addComment: () => Promise.resolve(createReview()),
    editComment: unused,
    deleteComment: unused,
    sendReview: () => Promise.resolve(createReview()),
    endReview: () => Promise.resolve(createEndedReview()),
    approveReview: () => Promise.resolve(createApprovedReview()),
    exportForAgent: () => Promise.resolve('# Review round 1'),
    ...changes,
  };
}
