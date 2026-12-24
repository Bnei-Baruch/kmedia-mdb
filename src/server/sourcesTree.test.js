import zlib from 'zlib';

import { mockServer, reply } from '../testing/server';
import reducer, { actions, groupRabash } from '../redux/modules/sources';

const leaf = (id, parent_id) => ({ id, parent_id, name: id, children: [] });

// With RABASH's articles and letters, from which the slice builds the "Group Articles" collection
const tree = () => [
  {
    id: 'rb', name: 'Rabash', children: [
      { id: 'rQ6sIUZK', parent_id: 'rb', name: 'Articles', children: groupRabash.slice(0, 20).map(id => leaf(id, 'rQ6sIUZK')) },
      { id: 'b8SHlrfH', parent_id: 'rb', name: 'Letters', children: groupRabash.slice(20).map(id => leaf(id, 'b8SHlrfH')) },
    ]
  },
  { id: 'bs', name: 'Baal HaSulam', children: [{ id: 'z1', parent_id: 'bs', name: 'A', children: [] }] },
];

// The sources slice after the server's sqdata request
const loaded = (uiLang = 'en') => reducer(undefined, actions.receiveSources({ sources: tree(), uiLang }));

// A fresh module each time: it keeps the trees it made
const load = async () => {
  vi.resetModules();
  return import('../../server/sourcesTree');
};

const fakeRes = () => {
  const res = { statusCode: 200, headers: {}, body: undefined };
  res.status = code => (res.statusCode = code, res);
  res.set    = (h, v) => (Object.assign(res.headers, typeof h === 'string' ? { [h]: v } : h), res);
  res.send   = b => (res.body = b, res);
  res.end    = () => res;
  return res;
};

const get = async (mod, file, headers = {}) => {
  const res  = fakeRes();
  const next = vi.fn();
  await mod.sourcesTreeFile({ params: { file }, headers }, res, next);
  return { res, next };
};

describe('splitSources', () => {
  it('leaves the tree out of the page state and names its file', async () => {
    const { splitSources } = await load();
    const state = { sources: loaded(), tags: { x: 1 } };

    const { state: page, script } = splitSources(state);

    expect(page.tags).toBe(state.tags);
    expect(page.sources).toEqual({ byId: {}, roots: [], loaded: false, uiLang: 'en' });
    expect(script).toMatch(/^window\.__sources=fetch\("\\u002Fsources-tree\\u002Fen\.[0-9a-f]{16}\.json",/);
  });

  it('keeps the same name while the tree is the same, a new one when it changes', async () => {
    const { sourcesTreeUrl } = await load();
    const a = sourcesTreeUrl(loaded());
    expect(sourcesTreeUrl(loaded())).toBe(a);

    const changed = reducer(loaded(), actions.hydrateSources({ ...loaded(), roots: ['bs', 'rb'] }));
    expect(sourcesTreeUrl(changed)).not.toBe(a);
  });

  it('gives up on a stalled tree request after 10 s, so the page asks the backend', async () => {
    const { splitSources } = await load();
    const { script } = splitSources({ sources: loaded() });

    vi.useFakeTimers();
    try {
      // A request that never answers, but stops when its signal aborts, like the browser's fetch
      const fetch = vi.fn((url, { signal }) => new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      }));
      // Node's AbortSignal.timeout runs on timers the fake ones do not replace
      const timeout = vi.fn(ms => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(new Error('timeout')), ms);
        return controller.signal;
      });
      const win = {};
      new Function('window', 'fetch', 'AbortSignal', script)(win, fetch, { timeout });

      expect(timeout).toHaveBeenCalledWith(10000);
      await vi.advanceTimersByTimeAsync(10000);
      await expect(win.__sources).resolves.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves the state alone when the server has no tree', async () => {
    const { splitSources } = await load();
    const state = { sources: reducer(undefined, { type: 'x' }) };
    expect(splitSources(state)).toEqual({ state, script: '' });
  });
});

describe('sourcesTreeFile', () => {
  let server;
  afterEach(() => server?.close());

  it('answers the tree a page named, kept for a year, without asking the backend', async () => {
    server    = mockServer([]);
    const mod = await load();
    const url = mod.sourcesTreeUrl(loaded('he'));

    const { res } = await get(mod, url.split('/').pop());

    expect(res.headers['Cache-Control']).toBe('public, max-age=31536000, immutable');
    expect(JSON.parse(res.body)).toEqual({ byId: loaded('he').byId, roots: ['rb', 'bs'], uiLang: 'he' });
    expect(server.calls).toEqual([]);
  });

  it('asks the backend for a tree it does not have (another server, or a restart): the same file', async () => {
    server    = mockServer([[/sqdata\?/, { sources: tree() }]]);
    const url = (await load()).sourcesTreeUrl(loaded('ru'));
    const mod = await load();

    const { res } = await get(mod, url.split('/').pop());

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]).toMatch(/ui_language=ru/);
    expect(res.headers['Cache-Control']).toBe('public, max-age=31536000, immutable');
    expect(JSON.parse(res.body).byId).toEqual(loaded('ru').byId);
  });

  it('answers an unknown hash with the current tree, not to be kept, and asks the backend at most once a minute', async () => {
    server    = mockServer([[/sqdata\?/, { sources: tree() }]]);
    const mod = await load();

    const first  = await get(mod, 'en.0123456789abcdef.json');
    const second = await get(mod, 'en.fedcba9876543210.json');

    expect(server.calls).toHaveLength(1);
    expect(first.res.headers['Cache-Control']).toBe('no-cache');
    expect(JSON.parse(second.res.body).roots).toEqual(['rb', 'bs']);
  });

  it('sends it compressed with brotli to a browser that takes it', async () => {
    server    = mockServer([]);
    const mod = await load();
    const url = mod.sourcesTreeUrl(loaded());

    const { res } = await get(mod, url.split('/').pop(), { 'accept-encoding': 'gzip, deflate, br, zstd' });

    expect(res.headers['Content-Encoding']).toBe('br');
    expect(JSON.parse(zlib.brotliDecompressSync(res.body)).byId).toEqual(loaded().byId);
  });

  it('404 for a name that is not a tree file', async () => {
    server    = mockServer([]);
    const mod = await load();
    for (const file of ['xx.0123456789abcdef.json', 'en.json', '../en.0123456789abcdef.json']) {
      const { res } = await get(mod, file);
      expect(res.statusCode).toBe(404);
    }

    expect(server.calls).toEqual([]);
  });

  it('passes a backend failure on', async () => {
    server    = mockServer([[/sqdata\?/, reply(500, {})]]);
    const mod = await load();

    const { next } = await get(mod, 'en.0123456789abcdef.json');

    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
});
