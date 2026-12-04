import { configureStore } from '@reduxjs/toolkit';

import { backendApi } from '../backendApi';
import mdb from '../../modules/mdb';
import settings from '../../modules/settings';
import trim from '../../modules/trim';
import lessons from '../../modules/lessons';
import sources from '../../modules/sources';
import tags from '../../modules/tags';
import recommended from '../../modules/recommended';
import publications from '../../modules/publications';

/** A minimal fetch Response for fetchBaseQuery. */
export const respond = (status, body) => Promise.resolve({
  ok     : status < 400,
  status,
  headers: new Map([['content-type', 'application/json']]),
  clone() {
    return this;
  },
  text: () => Promise.resolve(JSON.stringify(body))
});

export const fetchedUrl = (fetchMock, call = 0) => String(fetchMock.mock.calls[call][0].url);

export const makeStore = () => configureStore({
  reducer   : { [backendApi.reducerPath]: backendApi.reducer, mdb, settings, trim, lessons, sources, tags, recommended, publications },
  middleware: gdm => gdm({ serializableCheck: false, immutableCheck: false }).concat(backendApi.middleware)
});
