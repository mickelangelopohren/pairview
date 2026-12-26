import type {
  AddCommentBody,
  ApproveReviewBody,
  ChangedFilesQuery,
  ChangeSettingsBody,
  ChangedFilesResponse,
  EndReviewBody,
  ErrorResponse,
  ExportResponse,
  FileBytesQuery,
  FileBytesResponse,
  FileDiffQuery,
  FileDiffResponse,
  LastApprovalResponse,
  LoadedReviewResponse,
  OpenReviewBody,
  ProjectsFolderResponse,
  ProjectsResponse,
  RefsResponse,
  ReviewResponse,
  ReviewTargetResponse,
  SendReviewBody,
  SetViewedBody,
  SettingsResponse,
  StatusResponse,
} from '@pairview/shared';
import { ClientError, PairviewClosedError, type ReviewClient } from '@pairview/web/client';

type Method = 'DELETE' | 'PATCH' | 'POST' | 'PUT';

const PAIRVIEW_CLOSED =
  'Pairview has closed. To keep reviewing, ask your agent to start a review, or run npx pairview in a terminal.';
const UNKNOWN_FAILURE = 'Pairview could not answer. See the terminal for details.';

export class HttpReviewClient implements ReviewClient {
  constructor(private readonly token: string) {}

  getProjectsFolder(): Promise<ProjectsFolderResponse> {
    return this.read('/projects-folder');
  }

  changeProjectsFolder(path: string): Promise<ProjectsFolderResponse> {
    return this.write('PUT', '/projects-folder', { path });
  }

  getSettings(): Promise<SettingsResponse> {
    return this.read('/settings');
  }

  changeSettings(changes: ChangeSettingsBody): Promise<SettingsResponse> {
    return this.write('PUT', '/settings', changes);
  }

  getStatus(): Promise<StatusResponse> {
    return this.read('/status');
  }

  listProjects(): Promise<ProjectsResponse> {
    return this.read('/projects');
  }

  listRefs(repoId: string): Promise<RefsResponse> {
    return this.read(`/projects/${encodeURIComponent(repoId)}/refs`);
  }

  findLastApproval(repoId: string): Promise<LastApprovalResponse> {
    return this.read(`/projects/${encodeURIComponent(repoId)}/last-approval`);
  }

  findReviewTarget(reviewId: string): Promise<ReviewTargetResponse> {
    return this.read(createAddress(reviewId, 'target'));
  }

  openReview(target: OpenReviewBody): Promise<LoadedReviewResponse> {
    return this.write('POST', '/reviews', target);
  }

  refreshReview(reviewId: string): Promise<LoadedReviewResponse> {
    return this.write('POST', createAddress(reviewId, 'refresh'));
  }

  getChangedFiles(reviewId: string, query: ChangedFilesQuery): Promise<ChangedFilesResponse> {
    return this.read(`${createAddress(reviewId, 'files')}?${formatQuery({ ...query })}`);
  }

  getFileDiff(reviewId: string, query: FileDiffQuery): Promise<FileDiffResponse> {
    return this.read(`${createAddress(reviewId, 'files/diff')}?${formatQuery({ ...query })}`);
  }

  getFileBytes(reviewId: string, query: FileBytesQuery): Promise<FileBytesResponse> {
    return this.read(`${createAddress(reviewId, 'files/bytes')}?${formatQuery({ ...query })}`);
  }

  setViewed(reviewId: string, file: SetViewedBody): Promise<ReviewResponse> {
    return this.write('PUT', createAddress(reviewId, 'files/viewed'), file);
  }

  addComment(reviewId: string, comment: AddCommentBody): Promise<ReviewResponse> {
    return this.write('POST', createAddress(reviewId, 'comments'), comment);
  }

  editComment(reviewId: string, commentId: string, body: string): Promise<ReviewResponse> {
    return this.write('PATCH', createCommentAddress(reviewId, commentId), { body });
  }

  deleteComment(reviewId: string, commentId: string): Promise<ReviewResponse> {
    return this.write('DELETE', createCommentAddress(reviewId, commentId));
  }

  sendReview(reviewId: string, round: SendReviewBody): Promise<ReviewResponse> {
    return this.write('POST', createAddress(reviewId, 'send'), round);
  }

  endReview(reviewId: string, ending: EndReviewBody): Promise<ReviewResponse> {
    return this.write('POST', createAddress(reviewId, 'end'), ending);
  }

  approveReview(reviewId: string, approval: ApproveReviewBody): Promise<ReviewResponse> {
    return this.write('POST', createAddress(reviewId, 'approve'), approval);
  }

  async exportForAgent(reviewId: string): Promise<string> {
    const { markdown } = await this.read<ExportResponse>(createAddress(reviewId, 'export'));

    return markdown;
  }

  private read<Response>(address: string): Promise<Response> {
    return this.request(address, { headers: this.createHeaders() });
  }

  private write<Response>(method: Method, address: string, body?: unknown): Promise<Response> {
    const headers = this.createHeaders();

    if (body === undefined) return this.request(address, { method, headers });

    const jsonHeaders = { ...headers, 'content-type': 'application/json' };

    return this.request(address, { method, headers: jsonHeaders, body: JSON.stringify(body) });
  }

  private createHeaders(): Record<string, string> {
    return { authorization: `Bearer ${this.token}` };
  }

  // The server and the app are built together, so the answer is trusted to have the right type.
  private async request<Answer>(address: string, options: RequestInit): Promise<Answer> {
    const response = await fetchFromServer(`/api${address}`, options);

    if (!response.ok) throw await createError(response);

    return (await response.json()) as Answer;
  }
}

async function fetchFromServer(address: string, options: RequestInit): Promise<Response> {
  try {
    return await fetch(address, options);
  } catch {
    throw new PairviewClosedError(PAIRVIEW_CLOSED);
  }
}

async function createError(response: Response): Promise<ClientError> {
  try {
    const { message } = (await response.json()) as ErrorResponse;

    return new ClientError(message);
  } catch {
    return new ClientError(UNKNOWN_FAILURE);
  }
}

function createAddress(reviewId: string, path: string): string {
  return `/reviews/${encodeURIComponent(reviewId)}/${path}`;
}

function createCommentAddress(reviewId: string, commentId: string): string {
  return createAddress(reviewId, `comments/${encodeURIComponent(commentId)}`);
}

function formatQuery(query: Record<string, string>): string {
  return new URLSearchParams(query).toString();
}
