/**
 * A small fetch wrapper that answers the way axios did, so the thunks that
 * read `{ data, status }` and `err.response` keep working:
 *
 *   const { data } = await request({ url, method: 'POST', data: { a: 1 } });
 *
 * - data is the json body (or the text, if it is not json; a Blob for responseType 'blob')
 * - a status of 400 or more rejects with an Error that has `response`
 * - no answer at all rejects with an Error that has `request` (and no `response`)
 */
const readBody = async (res, responseType) => {
  if (responseType === 'blob') {
    return res.blob();
  }

  const text = await res.text();
  if (responseType === 'text' || text === '') {
    return text;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Like axios: a header given as undefined or null is left out (fetch would send "undefined").
const cleanHeaders = headers => Object.fromEntries(
  Object.entries(headers || {}).filter(([, v]) => v !== undefined && v !== null)
);

const hasHeader = (headers, name) => Object.keys(headers).some(k => k.toLowerCase() === name);

// What axios sent: fetch alone sends */*, and a backend may pick the format by Accept.
const DEFAULT_ACCEPT = 'application/json, text/plain, */*';

export const request = async ({ url, method = 'GET', headers, data, responseType }) => {
  const init = { method, headers: cleanHeaders(headers) };
  if (!hasHeader(init.headers, 'accept')) {
    init.headers.Accept = DEFAULT_ACCEPT;
  }

  if (data !== undefined && method !== 'GET') {
    if (typeof data === 'string') {
      init.body = data;
    } else {
      // Like axios: an object goes as json, with the json content type unless one is given.
      init.body = JSON.stringify(data);
      if (!hasHeader(init.headers, 'content-type')) {
        init.headers['Content-Type'] = 'application/json';
      }
    }
  }

  let res;
  try {
    // A Request, as RTK Query sends, so tests mock one fetch for both.
    res = await fetch(new Request(url, init));
  } catch (cause) {
    const err   = new Error(cause?.message || 'Network Error');
    err.code    = 'ERR_NETWORK';
    err.request = { url, method };
    throw err;
  }

  const response = {
    data      : await readBody(res, responseType),
    status    : res.status,
    statusText: res.statusText || `${res.status}`,
    headers   : res.headers
  };

  if (res.status >= 400) {
    const err    = new Error(`Request failed with status code ${res.status}`);
    err.request  = { url, method };
    err.response = response;
    throw err;
  }

  return response;
};
