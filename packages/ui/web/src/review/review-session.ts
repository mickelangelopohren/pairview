import type {
  AddCommentBody,
  ChangedFilesQuery,
  ChangeSettingsBody,
  ChangedFilesResponse,
  LoadedReviewResponse,
  OpenReviewBody,
  ReviewResponse,
  SettingsResponse,
} from '@pairview/shared';
import { PairviewClosedError } from '../client/client-error.js';
import type { ReviewClient } from '../client/review-client.js';
import { describeError } from '../common/describe-error.js';
import { sortLikeTree } from '../tree/build-tree.js';

export type Comparison = ChangedFilesQuery['mode'];
export type ChangedFile = ChangedFilesResponse[number];
// Omit alone would join the two kinds of comment into one.
type WithoutRound<Body> = Body extends unknown ? Omit<Body, 'roundId'> : never;
export type NewComment = WithoutRound<AddCommentBody>;
export type EndingSettings = SettingsResponse;

export interface LoadedReview {
  readonly review: ReviewResponse;
  readonly snapshotId: string;
  readonly comparison: Comparison;
  readonly files: readonly ChangedFile[];
}

export interface SessionState {
  readonly loaded: LoadedReview | null;
  readonly error: string | null;
  readonly busy: boolean;
  readonly endingSettings: EndingSettings;
  // What the user wrote the last time they approved a review of this project.
  readonly lastApprovalMessage: string;
  // Pairview stops in a few seconds, since the review that ended was the last one.
  readonly closing: boolean;
  // Pairview has stopped, so the page cannot do anything more.
  readonly closed: boolean;
}

type SavedComparisons = Pick<Storage, 'getItem' | 'setItem'>;

const COMPARISON_KEY = 'pairview-comparison';

// Holds the open review. Methods never reject: failures go to `state.error`.
export class ReviewSession {
  private currentState: SessionState = {
    loaded: null,
    error: null,
    busy: false,
    endingSettings: { askBeforeEnding: true, askBeforeEndingWithUnsentComments: true },
    lastApprovalMessage: '',
    closing: false,
    closed: false,
  };
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly client: ReviewClient,
    private readonly savedComparisons: SavedComparisons,
  ) {}

  readonly getState = (): SessionState => this.currentState;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  dismissError(): void {
    this.update({ error: null });
  }

  open({ repoId, baseRef, headRef }: OpenReviewBody): Promise<boolean> {
    return this.runBusy(async () => {
      const opening = this.client.openReview({ repoId, baseRef, headRef });
      const reading = this.client.getSettings();
      const finding = this.client.findLastApproval(repoId);
      const [response, endingSettings, lastApproval] = await Promise.all([
        opening,
        reading,
        finding,
      ]);
      this.update({ endingSettings, lastApprovalMessage: lastApproval.message });
      await this.load(response);
    });
  }

  refresh(): Promise<boolean> {
    return this.runBusy(async () => {
      const { review } = this.getLoaded();
      const response = await this.client.refreshReview(review.id);
      await this.load(response);
    });
  }

  compare(comparison: Comparison): Promise<boolean> {
    return this.runBusy(async () => {
      const loaded = this.getLoaded();
      const { review, snapshotId } = loaded;
      const files = await this.listFiles(review.id, snapshotId, comparison);
      this.savedComparisons.setItem(getComparisonKey(review), comparison);
      this.update({ loaded: { ...this.getLoaded(), comparison, files } });
    });
  }

  send(): Promise<boolean> {
    return this.runBusy(async () => {
      const { review, snapshotId } = this.getLoaded();
      const sent = { roundId: review.openRound.id, snapshotId };
      await this.client.sendReview(review.id, sent);
      const response = await this.client.refreshReview(review.id);
      await this.load(response);
    });
  }

  end(allowUnsentComments: boolean): Promise<boolean> {
    return this.finish(({ id }) => this.client.endReview(id, { allowUnsentComments }));
  }

  approve(message: string, allowUnsentComments: boolean): Promise<boolean> {
    const approval = { message, allowUnsentComments };

    return this.finish(({ id }) => this.client.approveReview(id, approval));
  }

  changeEndingSettings(changes: ChangeSettingsBody): Promise<boolean> {
    return this.run(async () => {
      const endingSettings = await this.client.changeSettings(changes);
      this.update({ endingSettings });
    });
  }

  // The tick changes at once, and goes back if the backend refuses it.
  async setViewed(file: ChangedFile, viewed: boolean): Promise<void> {
    const { path, contentHash } = file;
    const { review } = this.getLoaded();
    const body = viewed ? { viewed, path, contentHash } : { viewed, path };

    this.markViewed(path, viewed);
    const saved = await this.run(async () => {
      await this.client.setViewed(review.id, body);
    });

    if (!saved) this.markViewed(path, !viewed);
  }

  addComment(comment: NewComment): Promise<boolean> {
    return this.changeReview(({ id, openRound }) => {
      return this.client.addComment(id, { ...comment, roundId: openRound.id });
    });
  }

  editComment(commentId: string, body: string): Promise<boolean> {
    return this.changeReview(({ id }) => this.client.editComment(id, commentId, body));
  }

  deleteComment(commentId: string): Promise<boolean> {
    return this.changeReview(({ id }) => this.client.deleteComment(id, commentId));
  }

  copyForAgent(copy: (text: string) => Promise<void>): Promise<boolean> {
    return this.run(async () => {
      const { review } = this.getLoaded();
      const text = await this.client.exportForAgent(review.id);
      await copy(text);
    });
  }

  private finish(
    endOrApprove: (review: ReviewResponse) => Promise<ReviewResponse>,
  ): Promise<boolean> {
    return this.runBusy(async () => {
      const ended = await endOrApprove(this.getLoaded().review);
      const closing = await this.readClosing();
      this.update({ loaded: { ...this.getLoaded(), review: ended }, closing });
    });
  }

  private changeReview(
    change: (review: ReviewResponse) => Promise<ReviewResponse>,
  ): Promise<boolean> {
    return this.run(async () => {
      const review = await change(this.getLoaded().review);
      this.update({ loaded: { ...this.getLoaded(), review } });
    });
  }

  // The review has ended already, so a status that cannot be read only means no closing message.
  private async readClosing(): Promise<boolean> {
    try {
      const { closing } = await this.client.getStatus();

      return closing;
    } catch {
      return false;
    }
  }

  private async load({ review, snapshot }: LoadedReviewResponse): Promise<void> {
    const comparison = this.chooseComparison(review);
    const files = await this.listFiles(review.id, snapshot.id, comparison);

    this.update({ loaded: { review, snapshotId: snapshot.id, comparison, files } });
  }

  private async listFiles(
    reviewId: string,
    snapshotId: string,
    mode: Comparison,
  ): Promise<readonly ChangedFile[]> {
    const files = await this.client.getChangedFiles(reviewId, { snapshotId, mode });

    return sortLikeTree(files);
  }

  // The first round has no earlier one to compare with.
  private chooseComparison(review: ReviewResponse): Comparison {
    if (review.sentRounds.length === 0) return 'full';

    const saved = this.savedComparisons.getItem(getComparisonKey(review));

    return saved === 'full' ? 'full' : 'round';
  }

  private markViewed(path: string, viewed: boolean): void {
    const loaded = this.getLoaded();
    const files = loaded.files.map((file) => (file.path === path ? { ...file, viewed } : file));

    this.update({ loaded: { ...loaded, files } });
  }

  private async runBusy(action: () => Promise<void>): Promise<boolean> {
    this.update({ busy: true });
    const succeeded = await this.run(action);
    this.update({ busy: false });

    return succeeded;
  }

  private async run(action: () => Promise<void>): Promise<boolean> {
    try {
      await action();
      this.update({ error: null, closed: false });

      return true;
    } catch (error) {
      const closed = error instanceof PairviewClosedError;
      this.update({ error: describeError(error), closed });

      return false;
    }
  }

  private getLoaded(): LoadedReview {
    const { loaded } = this.currentState;

    if (loaded === null) throw new Error('The review is not open yet');

    return loaded;
  }

  private update(changes: Partial<SessionState>): void {
    this.currentState = { ...this.currentState, ...changes };

    for (const notify of this.listeners) notify();
  }
}

export function isEnded(review: ReviewResponse): boolean {
  return review.status === 'ended';
}

export function isApproved(review: ReviewResponse): boolean {
  return review.approval !== null;
}

function getComparisonKey(review: ReviewResponse): string {
  return `${COMPARISON_KEY}-${review.id}`;
}
