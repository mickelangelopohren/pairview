import { afterEach, describe, expect, it, vi } from 'vitest';
import { PairviewClosedError } from '@pairview/web/client';
import { HttpReviewClient } from '../../src/index.js';

const client = new HttpReviewClient('secret');
const fetchFromServer = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', fetchFromServer);

afterEach(() => {
  fetchFromServer.mockReset();
});

function answer(body: unknown, status = 200): void {
  fetchFromServer.mockResolvedValue(Response.json(body, { status }));
}

describe('HttpReviewClient', () => {
  it('sends the token', async () => {
    answer([]);

    await expect(client.listProjects()).resolves.toEqual([]);

    const headers = { authorization: 'Bearer secret' };
    expect(fetchFromServer).toHaveBeenCalledWith('/api/projects', { headers });
  });

  it('escapes the values in addresses', async () => {
    answer({});

    await client.getFileDiff('a/b', { snapshotId: 's', path: 'x & y.ts', mode: 'full' });

    const [address] = fetchFromServer.mock.calls[0] ?? [];
    expect(address).toBe('/api/reviews/a%2Fb/files/diff?snapshotId=s&path=x+%26+y.ts&mode=full');
  });

  it('sends changes as JSON', async () => {
    answer({});

    await client.editComment('review', 'comment', 'New text');

    expect(fetchFromServer).toHaveBeenCalledWith('/api/reviews/review/comments/comment', {
      method: 'PATCH',
      headers: { authorization: 'Bearer secret', 'content-type': 'application/json' },
      body: '{"body":"New text"}',
    });
  });

  it('sends no content type without a body, which the server would refuse', async () => {
    answer({});

    await client.refreshReview('review');

    expect(fetchFromServer).toHaveBeenCalledWith('/api/reviews/review/refresh', {
      method: 'POST',
      headers: { authorization: 'Bearer secret' },
    });
  });

  it('ends a review', async () => {
    answer({});

    await client.endReview('review', { allowUnsentComments: true });

    expect(fetchFromServer).toHaveBeenCalledWith('/api/reviews/review/end', {
      method: 'POST',
      headers: { authorization: 'Bearer secret', 'content-type': 'application/json' },
      body: '{"allowUnsentComments":true}',
    });
  });

  it('approves a review', async () => {
    answer({});

    await client.approveReview('review', { message: 'Open the PR', allowUnsentComments: true });

    expect(fetchFromServer).toHaveBeenCalledWith('/api/reviews/review/approve', {
      method: 'POST',
      headers: { authorization: 'Bearer secret', 'content-type': 'application/json' },
      body: '{"message":"Open the PR","allowUnsentComments":true}',
    });
  });

  it('finds the last approval of a project', async () => {
    answer({ message: 'Open the PR' });

    await expect(client.findLastApproval('a/b')).resolves.toEqual({ message: 'Open the PR' });

    const headers = { authorization: 'Bearer secret' };
    expect(fetchFromServer).toHaveBeenCalledWith('/api/projects/a%2Fb/last-approval', { headers });
  });

  it('finds the target of a linked review', async () => {
    const target = { repoId: 'r', projectName: 'shop', baseRef: 'main', headRef: 'feature' };
    answer(target);

    await expect(client.findReviewTarget('review')).resolves.toEqual(target);

    const headers = { authorization: 'Bearer secret' };
    expect(fetchFromServer).toHaveBeenCalledWith('/api/reviews/review/target', { headers });
  });

  it('reads the settings', async () => {
    const settings = { askBeforeEnding: false };
    answer(settings);

    await expect(client.getSettings()).resolves.toEqual(settings);

    const headers = { authorization: 'Bearer secret' };
    expect(fetchFromServer).toHaveBeenCalledWith('/api/settings', { headers });
  });

  it('reads whether Pairview is closing', async () => {
    answer({ closing: true });

    await expect(client.getStatus()).resolves.toEqual({ closing: true });

    const headers = { authorization: 'Bearer secret' };
    expect(fetchFromServer).toHaveBeenCalledWith('/api/status', { headers });
  });

  it('changes the settings', async () => {
    const settings = { askBeforeEnding: false };
    answer(settings);

    await client.changeSettings(settings);

    expect(fetchFromServer).toHaveBeenCalledWith('/api/settings', {
      method: 'PUT',
      headers: { authorization: 'Bearer secret', 'content-type': 'application/json' },
      body: '{"askBeforeEnding":false}',
    });
  });

  it("fails with the server's message", async () => {
    answer({ code: 'review-not-found', message: 'This review does not exist.' }, 404);

    await expect(client.refreshReview('x')).rejects.toThrow('This review does not exist.');
  });

  it('fails clearly when the answer is not from Pairview', async () => {
    fetchFromServer.mockResolvedValue(new Response('<html>', { status: 502 }));

    await expect(client.listProjects()).rejects.toThrow('Pairview could not answer.');
  });

  it('says when Pairview has closed', async () => {
    fetchFromServer.mockRejectedValue(new TypeError('fetch failed'));

    const projects = client.listProjects();

    await expect(projects).rejects.toBeInstanceOf(PairviewClosedError);
    await expect(projects).rejects.toThrow(
      /^Pairview has closed\..* run npx pairview in a terminal\.$/,
    );
  });
});
