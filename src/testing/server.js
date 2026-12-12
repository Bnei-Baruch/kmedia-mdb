import axios from 'axios';

/**
 * A fake backend for page tests. One route table answers both RTK Query
 * (global fetch) and the sagas (axios), so a page renders with its real store.
 *
 *   const server = mockServer([
 *     [/\/home\?/, homeData],                       // 200 + json
 *     [/banners-list/, reply(500, {})],              // another status
 *   ]);
 *   [/slow/, () => promise]  // a route may answer later (resolve to a body or a reply)
 *
 * Anything that is not a reply() is a 200 json body, even an object with
 * status and body fields.
 *   server.calls      // every url requested
 *   server.unmatched  // urls no route answered (404)
 *   server.close()    // puts the original fetch and axios adapter back
 *
 * fetch is a plain function, not vi.fn: with mockReset on, a mock
 * would be emptied between tests, so a server made in beforeAll would stop answering.
 */
/**
 * A minimal fetch Response, enough for RTK's fetchBaseQuery. An undefined body
 * is empty, as with axios (JSON.stringify(undefined) would give undefined).
 */
export const jsonResponse = (status, body) => ({
  ok     : status < 400,
  status,
  headers: new Map([['content-type', 'application/json']]),
  clone() {
    return this;
  },
  text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body))
});

const REPLY = Symbol('reply');

// A route's answer with a status other than 200: [/re/, reply(500, {})].
export const reply = (status, body) => ({ [REPLY]: true, status, body });

export const mockServer = routes => {
  const calls     = [];
  const unmatched = [];

  const answer = url => {
    calls.push(url);
    const route = routes.find(([pattern]) => pattern.test(url));
    if (!route) {
      unmatched.push(url);
      return reply(404, { error: `no mock for ${url}` });
    }

    const toResponse = value => (value?.[REPLY] ? value : { status: 200, body: value });
    const value      = typeof route[1] === 'function' ? route[1](url) : route[1];
    return value && typeof value.then === 'function' ? value.then(toResponse) : toResponse(value);
  };

  const originalAdapter = axios.defaults.adapter;
  const originalFetch   = global.fetch;

  global.fetch = req => Promise.resolve(answer(String(req.url || req))).then(({ status, body }) => jsonResponse(status, body));

  axios.defaults.adapter = config => {
    const url = axios.getUri(config);
    return Promise.resolve(answer(url)).then(({ status, body }) => {
      const response = { data: body, status, statusText: `${status}`, headers: {}, config };
      if (status >= 400) {
        const err    = new Error(`Request failed with status code ${status}`);
        err.response = response;
        err.config   = config;
        throw err;
      }

      return response;
    });
  };

  return {
    calls,
    unmatched,
    close() {
      global.fetch = originalFetch;
      axios.defaults.adapter = originalAdapter;
    }
  };
};
