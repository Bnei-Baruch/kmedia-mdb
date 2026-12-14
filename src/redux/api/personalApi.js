import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import { MY_NAMESPACE_LABELS, MY_NAMESPACE_PLAYLIST_EDIT, MY_NAMESPACE_PLAYLISTS } from '../../helpers/consts';
import { makeParams, MDB_REST_API_URL, PERSONAL_API_BACKEND } from '../../helpers/urls';
import { kcUpdateToken } from '../../pkg/ksAdapter/adapter';
import logger from '../../logger/logger.js';
import { selectors as authSelectors } from '../modules/auth';

const NAMESPACE = 'personalApi';

/*
 * The personal API (my lists, notes, reaction counts) and creating mdb labels.
 * Every request carries the user's token when there is one. The my and
 * myNotes slices keep the data, so the thunks there call these endpoints
 * through ask and change below and nothing stays cached here.
 */

// No baseUrl: endpoints give full urls (a relative baseUrl would be joined in front of them).
// The body is read by its content type: a plain-text answer (a gateway's 401, a
// DELETE saying "OK") is text, as with helpers/http, not a parsing error.
const withToken = fetchBaseQuery({
  responseHandler: 'content-type',
  prepareHeaders: (headers, { getState }) => {
    const token = authSelectors.getToken(getState().auth);
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `bearer ${token}`);
    }

    return headers;
  }
});

// A 401 refreshes the token and tries once more with the new one.
export const personalQuery = async (args, api, extraOptions) => {
  const res = await withToken(args, api, extraOptions);
  // originalStatus: a body that claims json but does not parse is a PARSING_ERROR.
  if ((res.error?.originalStatus ?? res.error?.status) !== 401) {
    return res;
  }

  let token;
  try {
    token = await kcUpdateToken();
  } catch (err) {
    logger.error(NAMESPACE, 'token refresh failed', err);
  }

  if (!token) {
    return res;
  }

  return withToken({ ...args, headers: { ...args.headers, Authorization: `bearer ${token}` } }, api, extraOptions);
};

// A GET sends its params as a query string, anything else as a json body.
const withParams = (url, params, method) => (
  method === 'GET' ? { url: `${url}?${makeParams(params)}` } : { url, method, body: params }
);

const CHANGE_ITEMS = { POST: 'add_items', PUT: 'update_items', DELETE: 'remove_items' };

// The url of a my namespace; id and a playlist's changeItems go into the path.
export const myArgs = ({ namespace, params: { id, ...params } = {}, method = 'GET' }) => {
  let path = namespace === MY_NAMESPACE_PLAYLIST_EDIT ? MY_NAMESPACE_PLAYLISTS : namespace;
  if (id) {
    path = `${path}/${id}`;
  }

  if (namespace === MY_NAMESPACE_PLAYLISTS && params.changeItems) {
    path = `${path}/${CHANGE_ITEMS[method] || ''}`;
    delete params.changeItems;
  }

  // Getting labels is not under rest/.
  const rest = namespace === MY_NAMESPACE_LABELS && method === 'GET' ? '' : 'rest/';
  return withParams(`${PERSONAL_API_BACKEND}${rest}${path}`, params, method);
};

const notesArgs = ({ params: { id, ...params } = {}, method = 'GET' }) => (
  withParams(`${PERSONAL_API_BACKEND}rest/notes${id ? `/${id}` : ''}`, params, method)
);

export const personalApi = createApi({
  reducerPath      : 'personalApi',
  baseQuery        : personalQuery,
  keepUnusedDataFor: 0,
  endpoints        : builder => ({
    my            : builder.query({ query: ({ namespace, params }) => myArgs({ namespace, params }) }),
    changeMy      : builder.mutation({ query: myArgs }),
    notes         : builder.query({ query: params => notesArgs({ params }) }),
    changeNote    : builder.mutation({ query: notesArgs }),
    // How many reactions units have: { uids, type }. Needs no token.
    reactionsCount: builder.query({ query: params => ({ url: `${PERSONAL_API_BACKEND}reaction_count?${makeParams(params)}` }) }),
    createLabel   : builder.mutation({ query: params => ({ url: `${MDB_REST_API_URL}labels/`, method: 'POST', body: params }) })
  })
});

// For thunks: always a fresh request, nothing kept in the cache. Both reject with { status, data } on failure.
export const ask = (dispatch, endpoint, arg) => (
  dispatch(personalApi.endpoints[endpoint].initiate(arg, { subscribe: false, forceRefetch: true })).unwrap()
);

export const change = (dispatch, endpoint, arg) => (
  dispatch(personalApi.endpoints[endpoint].initiate(arg, { track: false })).unwrap()
);
