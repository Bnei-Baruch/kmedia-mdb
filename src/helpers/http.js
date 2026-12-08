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

export const request = async ({ url, method = 'GET', headers, data, responseType }) => {
  const init = { method, headers };
  if (data !== undefined && method !== 'GET') {
    init.body = typeof data === 'string' ? data : JSON.stringify(data);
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

export const get = (url, config = {}) => request({ ...config, url });
