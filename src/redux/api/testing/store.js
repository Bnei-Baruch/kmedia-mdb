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

export const fetchedUrl = (fetchMock, call = 0) => String(fetchMock.mock.calls[call][0].url);

export const makeStore = () => configureStore({
  reducer   : { [backendApi.reducerPath]: backendApi.reducer, mdb, settings, trim, lessons, sources, tags, recommended, publications },
  middleware: gdm => gdm({ serializableCheck: false, immutableCheck: false }).concat(backendApi.middleware)
});
