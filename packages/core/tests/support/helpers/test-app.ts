import {
  createAddComment,
  createDeleteComment,
  createEditComment,
  createEndReview,
  createExportForAgent,
  createGetChangedFiles,
  createGetFileContent,
  createGetFileDiff,
  createListProjects,
  createListRefs,
  createListReviews,
  createOpenReview,
  createRefreshReview,
  createSendReview,
  createSetViewed,
  type AddComment,
  type DeleteComment,
  type EditComment,
  type EndReview,
  type ExportForAgent,
  type GetChangedFiles,
  type GetFileContent,
  type GetFileDiff,
  type ListProjects,
  type ListRefs,
  type ListReviews,
  type OpenReview,
  type RefreshReview,
  type SendReview,
  type SetViewed,
} from '../../../src/index.js';
import { FakeClock } from '../fakes/fake-clock.js';
import { FakeLineDiff } from '../fakes/fake-line-diff.js';
import { FakeGit } from '../fakes/fake-git.js';
import { InMemoryReviews } from '../fakes/in-memory-reviews.js';
import { InMemorySnapshots } from '../fakes/in-memory-snapshots.js';
import { SequentialIds } from '../fakes/sequential-ids.js';
import { STARTED_AT } from '../fixtures/review-fixtures.js';

export class TestApp {
  readonly clock = new FakeClock(STARTED_AT);
  readonly ids = new SequentialIds();
  readonly git = new FakeGit();
  readonly lineDiff = new FakeLineDiff();
  readonly reviews = new InMemoryReviews();
  readonly snapshots = new InMemorySnapshots();

  readonly openReview: OpenReview = createOpenReview(this);
  readonly refreshReview: RefreshReview = createRefreshReview(this);
  readonly addComment: AddComment = createAddComment(this);
  readonly editComment: EditComment = createEditComment(this);
  readonly deleteComment: DeleteComment = createDeleteComment(this);
  readonly setViewed: SetViewed = createSetViewed(this);
  readonly sendReview: SendReview = createSendReview(this);
  readonly endReview: EndReview = createEndReview(this);
  readonly listProjects: ListProjects = createListProjects(this);
  readonly listRefs: ListRefs = createListRefs(this);
  readonly listReviews: ListReviews = createListReviews(this);
  readonly getChangedFiles: GetChangedFiles = createGetChangedFiles(this);
  readonly getFileDiff: GetFileDiff = createGetFileDiff(this);
  readonly getFileContent: GetFileContent = createGetFileContent(this);
  readonly exportForAgent: ExportForAgent = createExportForAgent(this);
}
