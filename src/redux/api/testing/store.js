import { vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

import { jsonResponse } from '../../../testing/server';

import { backendApi } from '../backendApi';
import mdb from '../../modules/mdb';
import settings from '../../modules/settings';
import trim from '../../modules/trim';
import lessons from '../../modules/lessons';
import sources from '../../modules/sources';
import tags from '../../modules/tags';
import recommended from '../../modules/recommended';
import publications from '../../modules/publications';

/** A fetch Response for fetchBaseQuery (same builder as mockServer). */
export const respond = (status, body) => Promise.resolve(jsonResponse(status, body));

/**
 * A fetch whose requests wait until the test answers them, to resolve
 * requests out of order: await answer(/url pattern/, body).
 */
export const deferredFetch = () => {
  const pending = [];
  const fetch   = vi.fn(req => new Promise(resolve => pending.push({ url: String(req.url), resolve })));
  const answer  = async (re, body) => {
    const i = pending.findIndex(p => re.test(p.url));
    if (i === -1) {
      throw new Error(`no pending request matches ${re}: ${pending.map(p => p.url).join(', ')}`);
    }

    pending.splice(i, 1)[0].resolve(await respond(200, body));
    await new Promise(r => setTimeout(r, 0));
  };

  return { fetch, answer, pending };
};

export const fetchedUrl = (fetchMock, call = 0) => String(fetchMock.mock.calls[call][0].url);

export const makeStore = () => configureStore({
  reducer   : { [backendApi.reducerPath]: backendApi.reducer, mdb, settings, trim, lessons, sources, tags, recommended, publications },
  middleware: gdm => gdm({ serializableCheck: false, immutableCheck: false }).concat(backendApi.middleware)
});
