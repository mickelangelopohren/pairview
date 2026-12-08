import {
  createAddComment,
  createDeleteComment,
  createEditComment,
  createOpenReview,
  createRefreshReview,
  createSendReview,
  createSetViewed,
  type AddComment,
  type DeleteComment,
  type EditComment,
  type OpenReview,
  type RefreshReview,
  type SendReview,
  type SetViewed,
} from '../../../src/index.js';
import { FakeClock } from '../fakes/fake-clock.js';
import { FakeGit } from '../fakes/fake-git.js';
import { InMemoryReviews } from '../fakes/in-memory-reviews.js';
import { InMemorySnapshots } from '../fakes/in-memory-snapshots.js';
import { SequentialIds } from '../fakes/sequential-ids.js';
import { STARTED_AT } from '../fixtures/review-fixtures.js';

export class TestApp {
  readonly clock = new FakeClock(STARTED_AT);
  readonly ids = new SequentialIds();
  readonly git = new FakeGit();
  readonly reviews = new InMemoryReviews();
  readonly snapshots = new InMemorySnapshots();

  readonly openReview: OpenReview = createOpenReview(this);
  readonly refreshReview: RefreshReview = createRefreshReview(this);
  readonly addComment: AddComment = createAddComment(this);
  readonly editComment: EditComment = createEditComment(this);
  readonly deleteComment: DeleteComment = createDeleteComment(this);
  readonly setViewed: SetViewed = createSetViewed(this);
  readonly sendReview: SendReview = createSendReview(this);
}
