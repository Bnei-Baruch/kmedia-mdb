import { afterEach, describe, expect, test, vi } from 'vitest';
import { Requests } from '../Api';
import { mockServer } from '../../testing/server';

vi.mock('../../pkg/ksAdapter/adapter', () => ({ kcUpdateToken: vi.fn(() => Promise.resolve('fresh')) }));

let server;
afterEach(() => server?.close());

describe('Requests.auth', () => {
  test('sends the token and a GET as query params', async () => {
    const headers = [];
    server        = mockServer([[/\/my\/rest\/likes/, { items: [] }]]);
    const { fetch } = global;
    global.fetch  = req => {
      headers.push(req.headers.get('Authorization'));
      return fetch(req);
    };

    const { data } = await Requests.auth({ page_no: 1 }, 'http://api.test/my/rest/likes', 'tok');
    expect(data).toEqual({ items: [] });
    expect(server.calls).toEqual(['http://api.test/my/rest/likes?page_no=1']);
    expect(headers).toEqual(['bearer tok']);
  });

  test('a 401 refreshes the token and tries once more', async () => {
    const tokens = [];
    server       = mockServer([[/\/my\/settings/, (url, { body }) => ({ ok: body })]]);
    const { fetch } = global;
    global.fetch = req => {
      const auth = req.headers.get('Authorization');
      tokens.push(auth);
      return auth === 'bearer old' ? Promise.resolve({ ok: false, status: 401, statusText: 'Unauthorized', headers: new Map(), text: () => Promise.resolve('') }) : fetch(req);
    };

    const { data } = await Requests.auth({ a: 1 }, 'http://api.test/my/settings', 'old', 'POST');
    expect(tokens).toEqual(['bearer old', 'bearer fresh']);
    expect(data).toEqual({ ok: { a: 1 } });
  });

  test('a failure is handed back, not thrown', async () => {
    server    = mockServer([[/\/my\/x/, () => ({ status: 500, body: { error: 'boom' } })]]);
    const res = await Requests.auth({}, 'http://api.test/my/x', 'tok');
    expect(res).toBeInstanceOf(Error);
    expect(res.response).toMatchObject({ status: 500, data: { error: 'boom' } });
  });
});
