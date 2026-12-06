import { backendApi, MDB_TAG } from './backendApi';
import { Requests } from '../../helpers/Api';
import { actions as mdbActions } from '../modules/mdb';
import { langParams } from './helpers';
import { mdbWriteGuard, STALE_RESPONSE } from './mdbCache';

// mdb entities are stored in the mdb slice (the cache keeps only ids), so
// selectors keep working and SSR serializes them once.
export const mdbApi = backendApi.injectEndpoints({
  endpoints: builder => ({
    /** A full unit (files, derived units...): content_units/:id. */
    unit: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async ({ id, ...langs }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, langs.contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        api.dispatch(mdbActions.unitRequested(id));
        const res = await baseQuery(`content_units/${id}?${Requests.makeParams(langParams(langs))}`);
        if (guard.stale()) {
          return STALE_RESPONSE; // the wipe already cleared its wip
        }

        if (res.error) {
          api.dispatch(mdbActions.fetchUnitFailure({ id, err: `${res.error.status}` }));
          return res;
        }

        api.dispatch(mdbActions.fetchUnitSuccess({ id, data: res.data }));
        return { data: id };
      }
    }),

    /** Labels by any labels api filter (id, content_unit, language...). */
    labels: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async ({ uiLanguage, contentLanguages, ...params }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res = await baseQuery(`labels?${Requests.makeParams({
          ...params,
          ...langParams({ uiLanguage, contentLanguages })
        })}`);
        if (res.error) {
          return res;
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const labels = res.data.labels || [];
        api.dispatch(mdbActions.receiveLabels(labels));
        return { data: labels.map(l => l.id) };
      }
    }),

    /**
     * All collections of some content types, without units: the collections
     * a section's filters list (holidays, programs, virtual lessons).
     */
    collectionsByType: builder.query({
      providesTags: [MDB_TAG],

      queryFn: async ({ contentType, uiLanguage, contentLanguages }, api, _extra, baseQuery) => {
        const guard = mdbWriteGuard(api, contentLanguages);
        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const res   = await baseQuery(`collections?${Requests.makeParams({
          page_no     : 1,
          page_size   : 1000,
          content_type: contentType,
          with_units  : false,
          ...langParams({ uiLanguage, contentLanguages })
        })}`);
        if (res.error) {
          return res;
        }

        if (guard.stale()) {
          return STALE_RESPONSE;
        }

        const collections = Array.isArray(res.data.collections) ? res.data.collections : [];
        api.dispatch(mdbActions.receiveCollections(collections));
        return { data: collections.map(c => c.id) };
      }
    })
  })
});

export const { useCollectionsByTypeQuery } = mdbApi;

/** collectionsByType args; a page and its SSR loader build them the same. */
export const collectionsByTypeArgs = (contentType, { uiLanguage, contentLanguages }) => ({ contentType, uiLanguage, contentLanguages });
