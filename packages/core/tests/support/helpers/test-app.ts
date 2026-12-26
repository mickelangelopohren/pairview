import {
  createAddComment,
  createApproveReview,
  createDeleteComment,
  createEditComment,
  createEndListenedReview,
  createEndReview,
  createExportForAgent,
  createFindLastApproval,
  createFindReview,
  createGetChangedFiles,
  createGetFileBytes,
  createGetFileContent,
  createGetFileDiff,
  createHasActiveReview,
  createListProjects,
  createListRefs,
  createListReviews,
  createOpenReview,
  createRecordAgentPid,
  createRefreshReview,
  createSendReview,
  createSetViewed,
  createStartListening,
  createStartReviewSession,
  createStopListening,
  createTakeApproval,
  createTakeUndeliveredRound,
  type AddComment,
  type ApproveReview,
  type DeleteComment,
  type EditComment,
  type EndListenedReview,
  type EndReview,
  type ExportForAgent,
  type FindLastApproval,
  type FindReview,
  type GetChangedFiles,
  type GetFileBytes,
  type GetFileContent,
  type GetFileDiff,
  type HasActiveReview,
  type ListProjects,
  type ListRefs,
  type ListReviews,
  type OpenReview,
  type RecordAgentPid,
  type RefreshReview,
  type SendReview,
  type SetViewed,
  type StartListening,
  type StartReviewSession,
  type StopListening,
  type TakeApproval,
  type TakeUndeliveredRound,
} from '../../../src/index.js';
import { FakeClock } from '../fakes/fake-clock.js';
import { FakeLineDiff } from '../fakes/fake-line-diff.js';
import { FakeGit } from '../fakes/fake-git.js';
import { InMemoryListenings } from '../fakes/in-memory-listenings.js';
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
  readonly listenings = new InMemoryListenings();

  readonly openReview: OpenReview = createOpenReview(this);
  readonly refreshReview: RefreshReview = createRefreshReview(this);
  readonly addComment: AddComment = createAddComment(this);
  readonly editComment: EditComment = createEditComment(this);
  readonly deleteComment: DeleteComment = createDeleteComment(this);
  readonly setViewed: SetViewed = createSetViewed(this);
  readonly sendReview: SendReview = createSendReview(this);
  readonly endReview: EndReview = createEndReview(this);
  readonly approveReview: ApproveReview = createApproveReview(this);
  readonly findLastApproval: FindLastApproval = createFindLastApproval(this);
  readonly listProjects: ListProjects = createListProjects(this);
  readonly listRefs: ListRefs = createListRefs(this);
  readonly listReviews: ListReviews = createListReviews(this);
  readonly getChangedFiles: GetChangedFiles = createGetChangedFiles(this);
  readonly getFileDiff: GetFileDiff = createGetFileDiff(this);
  readonly getFileBytes: GetFileBytes = createGetFileBytes(this);
  readonly getFileContent: GetFileContent = createGetFileContent(this);
  readonly exportForAgent: ExportForAgent = createExportForAgent(this);
  readonly findReview: FindReview = createFindReview(this);
  readonly hasActiveReview: HasActiveReview = createHasActiveReview(this);
  readonly startListening: StartListening = createStartListening(this);
  readonly stopListening: StopListening = createStopListening(this);
  readonly recordAgentPid: RecordAgentPid = createRecordAgentPid(this);
  readonly takeApproval: TakeApproval = createTakeApproval(this);
  readonly takeUndeliveredRound: TakeUndeliveredRound = createTakeUndeliveredRound(this);
  readonly startReviewSession: StartReviewSession = createStartReviewSession(this);
  readonly endListenedReview: EndListenedReview = createEndListenedReview(this);
}
