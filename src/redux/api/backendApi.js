import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_BACKEND } from '../../helpers/urls';

// For urls outside API_BACKEND (CMS, feed). fetchBaseQuery keeps only
// protocol urls as they are; a relative one, like the Docker build's
// /backend/cms/, it would join onto baseUrl (/backend/backend/cms/).
export const anyUrlQuery = fetchBaseQuery();

// Endpoints that keep mdb ids in their cache (see mdbCache.js).
export const MDB_TAG = 'mdb';

export const backendApi = createApi({
  reducerPath      : 'backendApi',
  keepUnusedDataFor: 10, // seconds; If user will click the "Back" button in 10 sec (or will return to prev parameters in any other way) - the result will still be in cache
  baseQuery        : fetchBaseQuery({
    baseUrl: API_BACKEND
  }),

  tagTypes: [MDB_TAG],

  // Real endpoints are injected in api files
  endpoints: () => ({})
});

