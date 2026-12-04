import { respond } from './testing/store';

describe('fetchViews', () => {
  afterEach(() => {
    delete global.fetch;
  });

  it('posts to a relative feed url as is, not under API_BACKEND', async () => {
    const env = { ...process.env };
    process.env.REACT_APP_API_BACKEND = '/backend/';
    process.env.REACT_APP_FEED        = '/feed/';
    try {
      let fetchViews;
      jest.isolateModules(() => {
        ({ fetchViews } = require('./helpers'));
      });
      global.fetch   = jest.fn(() => respond(200, { views: [42] }));
      const dispatch = jest.fn();
      const api      = { dispatch, getState: () => ({ recommended: { views: {} } }), signal: new AbortController().signal };

      await fetchViews(['u1'], api);

      expect(String(global.fetch.mock.calls[0][0].url)).toBe('/feed/views');
      expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ payload: { u1: 42 } }));
    } finally {
      process.env = env;
    }
  });

  const api = dispatch => ({ dispatch, getState: () => ({ recommended: { views: {} } }), signal: new AbortController().signal });

  it('a 200 with no body only loses the counts', async () => {
    const { fetchViews } = require('./helpers');
    global.fetch   = jest.fn(() => respond(200, null));
    const dispatch = jest.fn();

    await expect(fetchViews(['u1'], api(dispatch))).resolves.toBeUndefined();
    expect(dispatch).not.toHaveBeenCalled();
  });

  // As on the server with a relative feed url: the request can't be built.
  it('a request that throws only loses the counts', async () => {
    const { fetchViews } = require('./helpers');
    global.fetch   = jest.fn(() => {
      throw new TypeError('Failed to parse URL from /feed/views');
    });
    const OriginalRequest = global.Request;
    global.Request = function () {
      throw new TypeError('Failed to parse URL from /feed/views');
    };
    const dispatch = jest.fn();
    try {
      await expect(fetchViews(['u1'], api(dispatch))).resolves.toBeUndefined();
    } finally {
      global.Request = OriginalRequest;
    }

    expect(dispatch).not.toHaveBeenCalled();
  });
});
