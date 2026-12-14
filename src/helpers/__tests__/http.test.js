import { afterEach, describe, expect, test } from 'vitest';
import { request } from '../http';
import { mockServer, reply } from '../../testing/server';

let server;
afterEach(() => server?.close());

describe('request', () => {
  test('answers json as data, with the status', async () => {
    server = mockServer([[/\/home/, { a: 1 }]]);
    await expect(request({ url: 'http://api.test/home' })).resolves.toMatchObject({ data: { a: 1 }, status: 200 });
  });

  test('sends a POST body as json, and no body on GET', async () => {
    server = mockServer([[/\/views/, (url, { body }) => ({ got: body })]]);
    const { data } = await request({ url: 'http://api.test/views', method: 'POST', data: JSON.stringify({ uids: ['x'] }) });
    expect(data).toEqual({ got: { uids: ['x'] } });
    await request({ url: 'http://api.test/views', data: { ignored: true } });
    expect(server.requests[1]).toMatchObject({ method: 'GET', body: undefined });
  });

  test('an object is sent as json with the json content type; a given one is kept', async () => {
    server          = mockServer([[/\/views/, (url, { body }) => ({ got: body })]]);
    const types     = [];
    const { fetch } = global;
    global.fetch    = req => {
      types.push(req.headers.get('Content-Type'));
      return fetch(req);
    };

    const { data } = await request({ url: 'http://api.test/views', method: 'POST', data: { a: 1 } });
    expect(data).toEqual({ got: { a: 1 } });
    await request({ url: 'http://api.test/views', method: 'POST', headers: { 'content-type': 'application/vnd.x+json' }, data: { a: 1 } });
    expect(types).toEqual(['application/json', 'application/vnd.x+json']);
  });

  test('a header given as undefined is left out; Accept then falls back to axios\'s default', async () => {
    server          = mockServer([[/\/file/, 'x']]);
    const sent      = [];
    const { fetch } = global;
    global.fetch    = req => {
      sent.push([req.headers.has('X-Debug'), req.headers.get('Accept')]);
      return fetch(req);
    };

    await request({ url: 'http://api.test/file', headers: { Accept: undefined, 'X-Debug': undefined } });
    await request({ url: 'http://api.test/file', headers: { accept: 'application/pdf' } });
    expect(sent).toEqual([[false, 'application/json, text/plain, */*'], [false, 'application/pdf']]);
  });

  test('a 4xx rejects with an Error that has the response', async () => {
    server = mockServer([[/\/person/, () => reply(404, { error: 'not found' })]]);
    const err = await request({ url: 'http://api.test/person/1' }).catch(e => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).toMatchObject({
      message : 'Request failed with status code 404',
      response: { status: 404, data: { error: 'not found' } }
    });
  });

  test('no answer rejects with request and no response', async () => {
    const { fetch } = global;
    global.fetch    = () => Promise.reject(new TypeError('fetch failed'));
    try {
      const err = await request({ url: 'http://api.test/x' }).catch(e => e);
      expect(err).toMatchObject({ code: 'ERR_NETWORK', request: { url: 'http://api.test/x' } });
      expect(err.response).toBeUndefined();
    } finally {
      global.fetch = fetch;
    }
  });

  test('a blob keeps the bytes as they came', async () => {
    const bytes     = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0xff, 0xd8, 0x80, 0x00]);
    const { fetch } = global;
    global.fetch    = () => Promise.resolve(new Response(bytes, { status: 200 }));
    try {
      const { data } = await request({ url: 'http://api.test/file.pdf', responseType: 'blob' });
      expect(new Uint8Array(await data.arrayBuffer())).toEqual(bytes);
    } finally {
      global.fetch = fetch;
    }
  });

  test('an empty body is an empty string', async () => {
    server = mockServer([[/\/ping/, undefined]]);
    await expect(request({ url: 'http://api.test/ping' })).resolves.toMatchObject({ data: '', status: 200 });
  });
});
