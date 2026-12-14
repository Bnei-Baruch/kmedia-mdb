import { makeStore, respond } from './testing/store';
import { fetchViews, loadViews } from './helpers';

// The real fetch, put back after each test.
const originalFetch = global.fetch;

describe('fetchViews', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('posts to a relative feed url as is, not under API_BACKEND', async () => {
    vi.stubEnv('REACT_APP_API_BACKEND', '/backend/');
    vi.stubEnv('REACT_APP_FEED', '/feed/');
    vi.resetModules();
    // Node's Request rejects relative urls; a browser resolves them against the page.
    const NodeRequest = global.Request;
    vi.stubGlobal('Request', class extends NodeRequest {
      constructor(input, init) {
        super(typeof input === 'string' ? new URL(input, window.location.href).href : input, init);
      }
    });
    try {
      const { fetchViews: fetchViewsRelative } = await import('./helpers');
      global.fetch   = vi.fn(() => respond(200, { views: [42] }));
      const dispatch = vi.fn();
      const api      = { dispatch, getState: () => ({ recommended: { views: {} } }), signal: new AbortController().signal };

      await fetchViewsRelative(['u1'], api);

      expect(String(global.fetch.mock.calls[0][0].url)).toBe(new URL('/feed/views', window.location.href).href);
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: { u1: 42 } }));
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });

  const api = dispatch => ({ dispatch, getState: () => ({ recommended: { views: {} } }), signal: new AbortController().signal });

  it('a 200 with no body only loses the counts', async () => {
    global.fetch   = vi.fn(() => respond(200, null));
    const dispatch = vi.fn();

    await expect(fetchViews(['u1'], api(dispatch))).resolves.toBeUndefined();
    expect(dispatch).not.toHaveBeenCalled();
  });

  // As on the server with a relative feed url: the request can't be built.
  it('a request that throws only loses the counts', async () => {
    global.fetch   = vi.fn(() => {
      throw new TypeError('Failed to parse URL from /feed/views');
    });
    const OriginalRequest = global.Request;
    global.Request = function () {
      throw new TypeError('Failed to parse URL from /feed/views');
    };
    const dispatch = vi.fn();
    try {
      await expect(fetchViews(['u1'], api(dispatch))).resolves.toBeUndefined();
    } finally {
      global.Request = OriginalRequest;
    }

    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('loadViews', () => {
  afterEach(() => {
    global.fetch = originalFetch;
  });

  // The thunk components and other thunks use (no queryFn api object).
  it('loads the missing views into the store', async () => {
    global.fetch = vi.fn(() => respond(200, { views: [5] }));
    const store  = makeStore();
    store.dispatch({ type: 'recommended/receiveViews', payload: { u1: 9 } });

    await store.dispatch(loadViews(['u1', 'u2']));
    await store.dispatch(loadViews(undefined));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(store.getState().recommended.views).toEqual({ u1: 9, u2: 5 });
  });
});
