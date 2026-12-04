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
});
