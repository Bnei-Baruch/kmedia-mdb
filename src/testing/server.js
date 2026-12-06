import axios from 'axios';

/**
 * A fake backend for page tests. One route table answers both RTK Query
 * (global fetch) and the thunks still on axios, so a page renders with its real store.
 *
 *   const server = mockServer([
 *     [/\/home\?/, homeData],                       // 200 + json
 *     [/banners-list/, reply(500, {})],              // another status
 *   ]);
 *   [/slow/, () => promise]  // a route may answer later (resolve to a body or a reply)
 *   [/start/, (url, { method, body }) => ...]   // the request's method and json body
 *   server.calls      // every url requested
 *   server.requests   // every request: { url, method, body }
 *   server.unmatched  // urls no route answered (404)
 *   server.close()    // puts the original fetch and axios adapter back
 *
 * Anything that is not a reply() is a 200 json body, even an object with
 * status and body fields.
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
  const requests  = [];
  const unmatched = [];

  const answer = (url, request = { method: 'GET' }) => {
    calls.push(url);
    requests.push({ url, ...request });
    const route = routes.find(([pattern]) => pattern.test(url));
    if (!route) {
      unmatched.push(url);
      return reply(404, { error: `no mock for ${url}` });
    }

    const toResponse = value => (value?.[REPLY] ? value : { status: 200, body: value });
    const value      = typeof route[1] === 'function' ? route[1](url, request) : route[1];
    return value && typeof value.then === 'function' ? value.then(toResponse) : toResponse(value);
  };

  const originalAdapter = axios.defaults.adapter;
  const originalFetch   = global.fetch;

  // A POST's json body is passed to route functions as request.body.
  const fetchRequest = async req => {
    const method = req.method || 'GET';
    const text   = method === 'GET' || !req.text ? '' : await req.clone().text();
    return { method, body: text ? JSON.parse(text) : undefined };
  };

  global.fetch = async req => {
    const { status, body } = await answer(String(req.url || req), await fetchRequest(req));
    return jsonResponse(status, body);
  };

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
    requests,
    unmatched,
    close() {
      global.fetch = originalFetch;
      axios.defaults.adapter = originalAdapter;
    }
  };
};

/**
 * The json bodies of the requests whose url matches re (mockServer sees urls
 * only). Call after mockServer; its close() puts the original fetch back.
 */
export const recordBodies = re => {
  const bodies = [];
  const { fetch } = global;
  global.fetch = async req => {
    if (re.test(String(req.url))) {
      bodies.push(JSON.parse(await req.clone().text()));
    }

    return fetch(req);
  };

  return bodies;
};
