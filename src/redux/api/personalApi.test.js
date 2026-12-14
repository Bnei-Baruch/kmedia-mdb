import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { actions as authActions } from '../modules/auth';
import { kcUpdateToken } from '../../pkg/ksAdapter/adapter';
import { jsonResponse, mockServer, reply } from '../../testing/server';
import { ask, change, myArgs } from './personalApi';

vi.mock('../../pkg/ksAdapter/adapter', () => ({ kcUpdateToken: vi.fn() }));

const MY = 'http://personal.test/';

const store = token => {
  const s = createStore(undefined, createMemoryHistory());
  token && s.dispatch(authActions.updateToken(token));
  return s;
};

// The Authorization header of every request, then the mock server's answer.
const recordAuth = (answer = () => undefined) => {
  const seen      = [];
  const { fetch } = global;
  global.fetch    = req => {
    seen.push(req.headers.get('Authorization'));
    return answer(req) || fetch(req);
  };
  return seen;
};

let server;
afterEach(() => server?.close());

describe('personalApi', () => {
  it('sends the token from the store; none without one', async () => {
    server     = mockServer([[/rest\/history\?/, { items: [] }]]);
    const seen = recordAuth();

    expect(await ask(store('tok').dispatch, 'my', { namespace: 'history', params: { page_no: 1 } })).toEqual({ items: [] });
    await ask(store(null).dispatch, 'my', { namespace: 'history', params: {} });

    expect(server.calls[0]).toBe(`${MY}rest/history?page_no=1`);
    expect(seen).toEqual(['bearer tok', null]);
  });

  it('a 401 refreshes the token and tries once more', async () => {
    kcUpdateToken.mockResolvedValue('fresh');
    server     = mockServer([[/rest\/folders$/, (url, { body }) => ({ id: 1, ...body })]]);
    const seen = recordAuth(req => (req.headers.get('Authorization') === 'bearer old' ? jsonResponse(401, {}) : undefined));

    const item = await change(store('old').dispatch, 'changeMy', { namespace: 'folders', params: { name: 'f' }, method: 'POST' });

    expect(seen).toEqual(['bearer old', 'bearer fresh']);
    expect(item).toEqual({ id: 1, name: 'f' });
  });

  it('a 401 with a plain-text body also refreshes the token', async () => {
    kcUpdateToken.mockResolvedValue('fresh');
    server     = mockServer([[/rest\/history/, { items: [] }]]);
    const seen = recordAuth(req => (req.headers.get('Authorization') === 'bearer old'
      ? new Response('Unauthorized', { status: 401, headers: { 'content-type': 'text/plain' } })
      : undefined));

    expect(await ask(store('old').dispatch, 'my', { namespace: 'history', params: {} })).toEqual({ items: [] });
    expect(seen).toEqual(['bearer old', 'bearer fresh']);
  });

  it('a 401 whose body does not parse as json also refreshes the token', async () => {
    kcUpdateToken.mockResolvedValue('fresh');
    server     = mockServer([[/rest\/history/, { items: [] }]]);
    const seen = recordAuth(req => (req.headers.get('Authorization') === 'bearer old'
      ? new Response('<html>', { status: 401, headers: { 'content-type': 'application/json' } })
      : undefined));

    expect(await ask(store('old').dispatch, 'my', { namespace: 'history', params: {} })).toEqual({ items: [] });
    expect(seen).toEqual(['bearer old', 'bearer fresh']);
  });

  it('a 2xx plain-text answer is the text, not an error', async () => {
    server = mockServer([]);
    recordAuth(() => new Response('OK', { status: 200, headers: { 'content-type': 'text/plain' } }));

    expect(await change(store('tok').dispatch, 'changeNote', { params: { id: 3 }, method: 'DELETE' })).toBe('OK');
  });

  it('a failed refresh gives back the 401', async () => {
    kcUpdateToken.mockRejectedValue(new Error('no session'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server = mockServer([[/rest\/history/, () => reply(401, {})]]);

    await expect(ask(store('old').dispatch, 'my', { namespace: 'history', params: {} })).rejects.toMatchObject({ status: 401 });
    expect(server.calls).toHaveLength(1);
  });

  it('a failure rejects with the status and body', async () => {
    server = mockServer([[/rest\/notes/, () => reply(500, { error: 'boom' })]]);

    await expect(ask(store('tok').dispatch, 'notes', { subject_uid: 'u1' }))
      .rejects.toEqual({ status: 500, data: { error: 'boom' } });
  });

  it('asks again every time and keeps nothing in the store', async () => {
    server  = mockServer([[/reaction_count\?/, []]]);
    const s = store(null);

    await ask(s.dispatch, 'reactionsCount', { uids: ['u1', 'u2'], type: 'LESSON_PART' });
    await ask(s.dispatch, 'reactionsCount', { uids: ['u1', 'u2'], type: 'LESSON_PART' });
    await change(s.dispatch, 'createLabel', { content_unit: 'u1' }).catch(() => {});
    await new Promise(r => setTimeout(r, 0));

    expect(server.calls.slice(0, 2)).toEqual([
      `${MY}reaction_count?uids=u1&uids=u2&type=LESSON_PART`,
      `${MY}reaction_count?uids=u1&uids=u2&type=LESSON_PART`
    ]);
    expect(server.calls[2]).toBe('http://mdb.test/labels/');
    expect(s.getState().personalApi.queries).toEqual({});
    expect(s.getState().personalApi.mutations).toEqual({});
  });
});

describe('myArgs', () => {
  it('puts the id in the path and sends a GET as a query', () => {
    expect(myArgs({ namespace: 'playlists', params: { id: 5, with_files: true } }))
      .toEqual({ url: `${MY}rest/playlists/5?with_files=true` });
  });

  it('edits a playlist under playlists and changes its items by method', () => {
    expect(myArgs({ namespace: 'playlists_edit', params: { id: 5, name: 'n' }, method: 'PUT' }))
      .toEqual({ url: `${MY}rest/playlists/5`, method: 'PUT', body: { name: 'n' } });
    expect(myArgs({ namespace: 'playlists', params: { id: 5, ids: [1], changeItems: true }, method: 'DELETE' }))
      .toEqual({ url: `${MY}rest/playlists/5/remove_items`, method: 'DELETE', body: { ids: [1] } });
    expect(myArgs({ namespace: 'playlists', params: { id: 5, items: [], changeItems: true }, method: 'POST' }).url)
      .toBe(`${MY}rest/playlists/5/add_items`);
  });

  it('gets labels outside rest/, changes them under it', () => {
    expect(myArgs({ namespace: 'labels', params: {} }).url).toBe(`${MY}labels?`);
    expect(myArgs({ namespace: 'labels', params: { name: 'l' }, method: 'POST' }).url).toBe(`${MY}rest/labels`);
  });

  it('does not change the params given', () => {
    const params = { id: 5, ids: [1], changeItems: true };
    myArgs({ namespace: 'playlists', params, method: 'DELETE' });
    expect(params).toEqual({ id: 5, ids: [1], changeItems: true });
  });
});
